import { ethers } from "ethers";
import { BackendClient } from "../api/client";
import { AppClientConfig, AppTransaction } from "../types/app";
import { PaymentUnconfirmedError, provesNothingWasSent } from "./paymentErrors";
import { pollForReceipt } from "./receiptPolling";

export type UserOpRPC = {
  sender: string;
  nonce: string;
  initCode: string;
  callData: string;
  callGasLimit: string;
  verificationGasLimit: string;
  preVerificationGas: string;
  maxFeePerGas: string;
  maxPriorityFeePerGas: string;
  paymasterAndData: string;
  signature: string;
};

type SponsorResponse = {
  paymasterAndData: string;
  preVerificationGas?: string;
  verificationGasLimit?: string;
  callGasLimit?: string;
  nonce?: string;
};

export type SendResult = {
  userOpHash: string;
  txHash?: string;
};

export type AmountUnit = "wei" | "token";

/**
 * What, in the receipt, proves this particular call actually did its work.
 *
 * Needed because this stack has no UserOperationEvent to consult. See
 * assertUserOpSucceeded — the short version is that the transaction is sent by
 * a sponsor EOA to a Citizen Wallet TokenEntryPoint, which absorbs a reverting
 * inner call, so the transaction mines with status 1 whether the transfer
 * happened or not. The only thing in the receipt that distinguishes the two is
 * the log the inner call would have emitted, and a reverted call emits none.
 */
type CallSuccessProof = {
  /** The contract expected to emit it. */
  address: string;
  /** topic0 and any indexed topics that must match. null is a wildcard. */
  topics: (string | null)[];
  /** Shown when the log is absent, which means the call did not do its work. */
  missingMessage: string;
  /** Optional extra check on the non-indexed data, e.g. a transfer amount. */
  verifyData?: (data: string) => string | null;
};
type RuntimeWalletConfig = AppClientConfig["wallet"];

export type RouteCandidate = {
  key: string;
  smartIndex: number;
  accountAddress: string;
  deployed: boolean;
  tokenBalanceRaw: ethers.BigNumber;
  tokenBalance: string;
};

export type RouteDiscovery = {
  ownerAddress: string;
  selectedCandidateKey: string;
  candidates: RouteCandidate[];
};

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function balanceOf(address owner) view returns (uint256)",
  "event Transfer(address indexed from, address indexed to, uint256 value)",
];

const ACCOUNT_ABI = [
  "function execute(address dest, uint256 value, bytes func)",
];

const SAFE_ACCOUNT_ABI = [
  "function execTransactionFromModule(address to, uint256 value, bytes data, uint8 operation) returns (bool success)",
];

const ACCOUNT_FACTORY_ABI = [
  "function getAddress(address owner, uint256 salt) view returns (address)",
  "function createAccount(address owner, uint256 salt) returns (address)",
];

const TOKEN_ENTRYPOINT_ABI = [
  "function getNonce(address sender, uint192 key) view returns (uint256)",
  "function getUserOpHash((address sender,uint256 nonce,bytes initCode,bytes callData,uint256 callGasLimit,uint256 verificationGasLimit,uint256 preVerificationGas,uint256 maxFeePerGas,uint256 maxPriorityFeePerGas,bytes paymasterAndData,bytes signature) userOp) view returns (bytes32)",
];

const NONCE_KEY_ZERO = 0;
const MAX_TRANSFER_LOG_WINDOWS = 24;
const TRANSFER_LOG_WINDOW = 9_500;
const DISCOVERY_BATCH_SIZE = 2;
const PROVIDER_POLLING_INTERVAL_MS = 2000;
const SMART_WALLET_DEPLOYMENT_TIMEOUT_MS = 90_000;
const SMART_WALLET_DEPLOYMENT_POLL_INTERVAL_MS = 1_500;
const routeDiscoveryCache = new Map<string, RouteDiscovery>();

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function toHex(value: ethers.BigNumberish): string {
  return normalizeHexQuantity(ethers.BigNumber.from(value).toHexString());
}

function normalizeHexQuantity(value: string): string {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed.startsWith("0x")) {
    throw new Error("Expected hex quantity");
  }

  const stripped = trimmed.slice(2).replace(/^0+/, "");
  return stripped ? `0x${stripped}` : "0x0";
}

function candidateKey(smartIndex: number): string {
  return `wallet:${smartIndex}`;
}

function formatTokenAmount(raw: string, config: AppClientConfig): string {
  try {
    const formatted = ethers.utils.formatUnits(raw, config.tokenDecimals);
    const [whole, fraction = ""] = formatted.split(".");
    const trimmed = fraction.replace(/0+$/, "");
    if (!trimmed) {
      return whole;
    }
    return `${whole}.${trimmed.slice(0, 4)}`;
  } catch {
    return "0";
  }
}

function resolveSelectedCandidate(candidates: RouteCandidate[]): string {
  if (candidates.length === 0) {
    return candidateKey(0);
  }

  const primaryCandidate = candidates.find((candidate) => candidate.smartIndex === 0);
  if (primaryCandidate && (primaryCandidate.deployed || primaryCandidate.tokenBalanceRaw.gt(0))) {
    return primaryCandidate.key;
  }

  const fundedOrDeployed = candidates.find((candidate) => candidate.deployed || candidate.tokenBalanceRaw.gt(0));
  if (fundedOrDeployed) {
    return fundedOrDeployed.key;
  }

  if (primaryCandidate) {
    return primaryCandidate.key;
  }

  return candidates[0].key;
}

function routeDiscoveryCacheKey(ownerAddress: string, config: AppClientConfig): string {
  return [
    config.activeChainId,
    config.wallet.accountFactory.trim().toLowerCase(),
    ownerAddress.trim().toLowerCase(),
  ].join(":");
}

function storeRouteDiscovery(discovery: RouteDiscovery, config: AppClientConfig): RouteDiscovery {
  routeDiscoveryCache.set(routeDiscoveryCacheKey(discovery.ownerAddress, config), discovery);
  return discovery;
}

export function getCachedRouteDiscovery(ownerAddress: string, config: AppClientConfig): RouteDiscovery | undefined {
  return routeDiscoveryCache.get(routeDiscoveryCacheKey(ownerAddress, config));
}

export function clearCachedRouteDiscovery(ownerAddress?: string, config?: AppClientConfig): void {
  if (!ownerAddress) {
    routeDiscoveryCache.clear();
    return;
  }
  if (config) {
    routeDiscoveryCache.delete(routeDiscoveryCacheKey(ownerAddress, config));
    return;
  }
  const normalizedOwner = ownerAddress.trim().toLowerCase();
  for (const key of routeDiscoveryCache.keys()) {
    if (key.endsWith(`:${normalizedOwner}`)) {
      routeDiscoveryCache.delete(key);
    }
  }
}

async function collectRouteCandidate(
  ownerAddress: string,
  smartIndex: number,
  config: AppClientConfig,
  provider: ethers.providers.JsonRpcProvider,
  token: ethers.Contract,
  factory: ethers.Contract,
): Promise<RouteCandidate | null> {
  const accountAddress = ethers.utils.getAddress(await factory.getAddress(ownerAddress, smartIndex));
  const [code, tokenBalanceRaw] = await Promise.all([
    provider.getCode(accountAddress),
    token.balanceOf(accountAddress) as Promise<ethers.BigNumber>,
  ]);
  const deployed = code !== "0x";

  if (smartIndex !== 0 && !deployed && tokenBalanceRaw.lte(0)) {
    return null;
  }

  return {
    key: candidateKey(smartIndex),
    smartIndex,
    accountAddress,
    deployed,
    tokenBalanceRaw,
    tokenBalance: ethers.utils.formatUnits(tokenBalanceRaw, config.tokenDecimals),
  };
}

export async function discoverRoutesForOwner(
  ownerAddress: string,
  config: AppClientConfig,
  provider: ethers.providers.JsonRpcProvider,
  options?: { forceRefresh?: boolean },
): Promise<RouteDiscovery> {
  const cached = options?.forceRefresh ? undefined : getCachedRouteDiscovery(ownerAddress, config);
  if (cached) {
    return cached;
  }

  const token = new ethers.Contract(config.tokenAddress, ERC20_ABI, provider);
  const factory = new ethers.Contract(config.wallet.accountFactory, ACCOUNT_FACTORY_ABI, provider);
  const candidates: RouteCandidate[] = [];

  for (let smartIndex = 0; smartIndex < config.maxSmartAccountScan; smartIndex += DISCOVERY_BATCH_SIZE) {
    const batch = Array.from(
      { length: Math.min(DISCOVERY_BATCH_SIZE, config.maxSmartAccountScan - smartIndex) },
      (_, offset) => smartIndex + offset,
    );
    const batchResults = await Promise.all(
      batch.map((index) => collectRouteCandidate(ownerAddress, index, config, provider, token, factory)),
    );
    for (const candidate of batchResults) {
      if (candidate) {
        candidates.push(candidate);
      }
    }
  }

  const selectedCandidateKey = resolveSelectedCandidate(candidates);
  return storeRouteDiscovery({ ownerAddress, selectedCandidateKey, candidates }, config);
}

export class SmartWalletService {
  private readonly provider: ethers.providers.JsonRpcProvider;
  private readonly backend: BackendClient;
  private readonly erc20: ethers.utils.Interface;
  private readonly token: ethers.Contract;
  private readonly account: ethers.utils.Interface;
  private readonly safeAccount: ethers.utils.Interface;
  private readonly accountFactory: ethers.Contract;
  private readonly tokenEntryPoint: ethers.Contract;
  private smartAccountAddressCache?: string;

  constructor(
    private readonly ownerSigner: ethers.Signer,
    private readonly owner: string,
    private readonly runtimeConfig: AppClientConfig,
    private readonly walletConfig: RuntimeWalletConfig,
    private readonly smartIndex: number,
    private readonly getAccessToken?: () => Promise<string | null>,
    smartAccountAddress?: string,
  ) {
    this.provider = new ethers.providers.JsonRpcProvider(runtimeConfig.rpcURL, {
      chainId: runtimeConfig.activeChainId,
      name: runtimeConfig.chainName,
    });
    this.provider.pollingInterval = PROVIDER_POLLING_INTERVAL_MS;
    this.backend = new BackendClient(
      walletConfig.backendURL,
      runtimeConfig.activeChainId,
      walletConfig.paymasterAddress,
      walletConfig.paymasterType,
      walletConfig.backendKind,
      getAccessToken,
    );

    this.erc20 = new ethers.utils.Interface(ERC20_ABI);
    this.token = new ethers.Contract(runtimeConfig.tokenAddress, ERC20_ABI, this.provider);
    this.account = new ethers.utils.Interface(ACCOUNT_ABI);
    this.safeAccount = new ethers.utils.Interface(SAFE_ACCOUNT_ABI);
    this.accountFactory = new ethers.Contract(walletConfig.accountFactory, ACCOUNT_FACTORY_ABI, this.provider);
    this.tokenEntryPoint = new ethers.Contract(walletConfig.entryPoint, TOKEN_ENTRYPOINT_ABI, this.provider);
    this.smartAccountAddressCache = smartAccountAddress ? ethers.utils.getAddress(smartAccountAddress) : undefined;
  }

  ownerAddress(): string {
    return this.owner;
  }

  signer(): ethers.Signer {
    return this.ownerSigner;
  }

  accessTokenProvider(): (() => Promise<string | null>) | undefined {
    return this.getAccessToken;
  }

  routeConfig(): RuntimeWalletConfig {
    return this.walletConfig;
  }

  clientConfig(): AppClientConfig {
    return this.runtimeConfig;
  }

  smartAccountIndex(): number {
    return this.smartIndex;
  }

  async smartAccountAddress(): Promise<string> {
    if (this.smartAccountAddressCache) {
      return this.smartAccountAddressCache;
    }

    const address = await this.accountFactory.getAddress(this.owner, this.smartIndex);
    this.smartAccountAddressCache = ethers.utils.getAddress(address);
    return this.smartAccountAddressCache;
  }

  async smartAccountBalance(): Promise<string> {
    const account = await this.smartAccountAddress();
    const balance: ethers.BigNumber = await this.token.balanceOf(account);
    return ethers.utils.formatUnits(balance, this.runtimeConfig.tokenDecimals);
  }

  async smartAccountBalanceRaw(): Promise<string> {
    const account = await this.smartAccountAddress();
    const balance: ethers.BigNumber = await this.token.balanceOf(account);
    return balance.toString();
  }

  private encodeAccountExecuteCallData(target: string, targetCallData: string): string {
    return this.walletConfig.paymasterType === "cw-safe"
      ? this.safeAccount.encodeFunctionData("execTransactionFromModule", [
          target,
          0,
          targetCallData,
          0, // operation = call
        ])
      : this.account.encodeFunctionData("execute", [
          target,
          0,
          targetCallData,
        ]);
  }

  private async hasDeployedCode(address: string): Promise<boolean> {
    const code = await this.provider.getCode(address);
    return code !== "0x";
  }

  private async waitForDeployedCode(address: string): Promise<boolean> {
    const startedAt = Date.now();
    while (Date.now() - startedAt < SMART_WALLET_DEPLOYMENT_TIMEOUT_MS) {
      if (await this.hasDeployedCode(address)) {
        return true;
      }
      await sleep(SMART_WALLET_DEPLOYMENT_POLL_INTERVAL_MS);
    }
    return false;
  }

  private async submitAccountContractCall(
    target: string,
    targetCallData: string,
    proof?: CallSuccessProof,
  ): Promise<SendResult> {
    const sender = await this.smartAccountAddress();
    const nonce: ethers.BigNumber = await this.tokenEntryPoint.getNonce(sender, NONCE_KEY_ZERO);
    const needsInitCode = nonce.eq(0) && !(await this.hasDeployedCode(sender));
    const accountExecuteCallData = this.encodeAccountExecuteCallData(target, targetCallData);

    const feeData = await this.provider.getFeeData();
    const maxPriorityFeePerGas =
      feeData.maxPriorityFeePerGas ?? feeData.gasPrice ?? ethers.BigNumber.from(0);
    const maxFeePerGas = feeData.maxFeePerGas ?? feeData.gasPrice ?? ethers.BigNumber.from(0);

    const callGasLimit = needsInitCode ? ethers.BigNumber.from(1_800_000) : ethers.BigNumber.from(450_000);
    const verificationGasLimit = needsInitCode
      ? ethers.BigNumber.from(2_500_000)
      : ethers.BigNumber.from(700_000);
    const preVerificationGas = needsInitCode
      ? ethers.BigNumber.from(180_000)
      : ethers.BigNumber.from(90_000);

    const initCode = needsInitCode
      ? ethers.utils.hexConcat([
          this.walletConfig.accountFactory,
          this.accountFactory.interface.encodeFunctionData("createAccount", [this.owner, this.smartIndex]),
        ])
      : "0x";

    const userOp: UserOpRPC = {
      sender,
      nonce: toHex(nonce),
      initCode,
      callData: accountExecuteCallData,
      callGasLimit: toHex(callGasLimit),
      verificationGasLimit: toHex(verificationGasLimit),
      preVerificationGas: toHex(preVerificationGas),
      maxFeePerGas: toHex(maxFeePerGas),
      maxPriorityFeePerGas: toHex(maxPriorityFeePerGas),
      paymasterAndData: "0x",
      signature: "0x",
    };

    const sponsorData = (await this.backend.sponsor(userOp, this.walletConfig.entryPoint)) as SponsorResponse;
    if (!sponsorData?.paymasterAndData) {
      throw new Error("Sponsor did not return paymasterAndData");
    }

    userOp.paymasterAndData = sponsorData.paymasterAndData;
    if (sponsorData.callGasLimit) {
      userOp.callGasLimit = normalizeHexQuantity(sponsorData.callGasLimit);
    }
    if (sponsorData.verificationGasLimit) {
      userOp.verificationGasLimit = normalizeHexQuantity(sponsorData.verificationGasLimit);
    }
    if (sponsorData.preVerificationGas) {
      userOp.preVerificationGas = normalizeHexQuantity(sponsorData.preVerificationGas);
    }
    if (sponsorData.nonce) {
      userOp.nonce = normalizeHexQuantity(sponsorData.nonce);
    }

    const userOpHash: string = await this.tokenEntryPoint.getUserOpHash(userOp);
    userOp.signature = await this.ownerSigner.signMessage(ethers.utils.arrayify(userOpHash));

    // From here on the payment may have gone out, whatever the answer looks
    // like: a dropped reply says nothing about whether the engine took it.
    let sentUserOpHash: string;
    try {
      sentUserOpHash = (await this.backend.sendUserOp(userOp, this.walletConfig.entryPoint)) as string;
    } catch (error) {
      if (provesNothingWasSent(error)) {
        throw error;
      }
      throw new PaymentUnconfirmedError(
        `We sent this payment but couldn't confirm it. Check your Activity before trying again. (${
          error instanceof Error ? error.message : String(error)
        })`,
      );
    }
    if (!sentUserOpHash) {
      throw new PaymentUnconfirmedError("We sent this payment but couldn't confirm it. Check your Activity before trying again.");
    }

    const polled = await pollForReceipt(() => this.backend.getReceipt(sentUserOpHash), 60, () => sleep(2_000));
    if (polled.kind === "receipt") {
      const receipt: any = polled.receipt;
      // The receipt is the BUNDLE transaction's receipt, and its existence
      // says nothing about whether OUR operation worked. A user operation
      // that reverts — an over-balance transfer, say — is absorbed by the
      // EntryPoint: the bundle mines "successfully" and the truth is
      // recorded in UserOperationEvent.success. A customer once paid for
      // pizza on the strength of the old existence check while their
      // transfer reverted on-chain, so the event's word is now the only
      // word that counts.
      this.assertUserOpSucceeded(receipt, sentUserOpHash, proof);
      const txHash = typeof receipt?.transactionHash === "string" ? receipt.transactionHash : undefined;
      return { userOpHash: sentUserOpHash, txHash };
    }

    // Two minutes of silence is neither success nor failure — the operation
    // may still land. Resolving quietly here is how a dropped payment once
    // wore a success screen; only an explicit answer from the chain gets to
    // do that now.
    throw new PaymentUnconfirmedError(
      polled.lastError
        ? "We couldn't reach the network to confirm this payment. Check your Activity before trying again — it has probably gone through."
        : "The network did not confirm this payment in time. Check your Activity before trying again — it may still go through.",
    );
  }

  /**
   * Throws unless the receipt proves this specific call did its work.
   *
   * The first version of this looked only for the EntryPoint's
   * UserOperationEvent and threw when it was absent. Right for a standard 4337
   * deployment, wrong for this one: our operations are not bundled through
   * EntryPoint.handleOps. The engine signs and sends the transaction itself,
   * from a sponsor EOA, to a Citizen Wallet TokenEntryPoint — and that contract
   * emits no UserOperationEvent. The receipt of a real, successful 9.01 SFLUV
   * send carries three logs: two from the account naming the TokenEntryPoint,
   * and the ERC-20 Transfer. No 0x49628fd1… topic appears anywhere in it, so
   * the scan fell through and every send in the app reported failure while
   * succeeding on chain. Senders then retried, and paid twice.
   *
   * What has not changed is why that check was added. The pizza payment
   * reverted inside a transaction that still mined with status 1, because the
   * TokenEntryPoint absorbs a failing inner call exactly as handleOps would. So
   * receipt.status is still no answer on its own, and "did the inner call
   * happen" is still a question for the logs — just for the log the call itself
   * emits, rather than a bookkeeping event this stack does not produce. A
   * reverted call emits nothing, so absence is the failure signal.
   *
   * The UserOperationEvent path stays in front of it: it is the better answer
   * where it exists, costs nothing where it does not, and means this keeps
   * working unchanged if the stack ever moves to a stock EntryPoint.
   */
  private assertUserOpSucceeded(receipt: any, userOpHash: string, proof?: CallSuccessProof): void {
    const logs: any[] = Array.isArray(receipt?.logs) ? receipt.logs : [];

    const userOpEventInterface = new ethers.utils.Interface([
      "event UserOperationEvent(bytes32 indexed userOpHash, address indexed sender, address indexed paymaster, uint256 nonce, bool success, uint256 actualGasCost, uint256 actualGasUsed)",
    ]);
    const eventTopic = userOpEventInterface.getEventTopic("UserOperationEvent").toLowerCase();
    const wanted = userOpHash.toLowerCase();

    for (const log of logs) {
      const topics: string[] = Array.isArray(log?.topics) ? log.topics : [];
      if ((topics[0] || "").toLowerCase() !== eventTopic) continue;
      if ((topics[1] || "").toLowerCase() !== wanted) continue;
      const parsed = userOpEventInterface.parseLog({ topics: log.topics, data: log.data });
      if (parsed.args.success) {
        return;
      }
      throw new Error(
        "This payment failed on-chain — nothing was sent. Check the amount against your balance and try again.",
      );
    }

    if (proof) {
      for (const log of logs) {
        if (String(log?.address || "").toLowerCase() !== proof.address.toLowerCase()) continue;
        const topics: string[] = Array.isArray(log?.topics) ? log.topics : [];
        const topicsMatch = proof.topics.every(
          (expected, index) =>
            expected === null || (topics[index] || "").toLowerCase() === expected.toLowerCase(),
        );
        if (!topicsMatch) continue;
        // The right event between the right parties. Anything still wrong with
        // it is about the value, and deserves its own message.
        const dataProblem = proof.verifyData?.(String(log?.data || "0x"));
        if (dataProblem) {
          // A transfer between the right two people did happen.
          throw new PaymentUnconfirmedError(dataProblem);
        }
        return;
      }
      throw new Error(proof.missingMessage);
    }

    // Nothing was asked for, so the transaction mining is all there is to go on.
    // Callers that care pass a proof; this is the floor, not the standard.
    const status = receipt?.status;
    const mined =
      status === undefined || status === null || status === 1 || status === "0x1" || status === true;
    if (!mined) {
      throw new Error("This transaction failed on-chain. Nothing was sent.");
    }
  }

  async ensureSmartWalletDeployed(): Promise<boolean> {
    const account = await this.smartAccountAddress();
    if (await this.hasDeployedCode(account)) {
      return true;
    }

    const deploymentCallData = this.erc20.encodeFunctionData("approve", [account, ethers.constants.Zero]);
    await this.submitAccountContractCall(this.runtimeConfig.tokenAddress, deploymentCallData);
    return this.waitForDeployedCode(account);
  }

  async recentTransfers(count = 25): Promise<AppTransaction[]> {
    const account = await this.smartAccountAddress();
    const normalizedAccount = account.toLowerCase();
    const transferTopic = this.token.interface.getEventTopic("Transfer");
    const accountTopic = ethers.utils.hexZeroPad(account, 32).toLowerCase();
    const latestBlock = await this.provider.getBlockNumber();
    const seenLogs = new Map<
      string,
      {
        blockNumber: number;
        logIndex: number;
        hash: string;
        amount: string;
        from: string;
        to: string;
      }
    >();

    let toBlock = latestBlock;
    for (let windowIndex = 0; windowIndex < MAX_TRANSFER_LOG_WINDOWS && toBlock >= 0; windowIndex++) {
      const fromBlock = Math.max(0, toBlock - TRANSFER_LOG_WINDOW + 1);
      const [outgoingLogs, incomingLogs] = await Promise.all([
        this.provider.getLogs({
          address: this.runtimeConfig.tokenAddress,
          fromBlock,
          toBlock,
          topics: [transferTopic, accountTopic],
        }),
        this.provider.getLogs({
          address: this.runtimeConfig.tokenAddress,
          fromBlock,
          toBlock,
          topics: [transferTopic, null, accountTopic],
        }),
      ]);

      for (const log of [...outgoingLogs, ...incomingLogs]) {
        const logKey = `${log.transactionHash}:${log.logIndex}`;
        if (seenLogs.has(logKey)) {
          continue;
        }

        const parsed = this.token.interface.parseLog(log);
        seenLogs.set(logKey, {
          blockNumber: log.blockNumber,
          logIndex: log.logIndex,
          hash: log.transactionHash,
          amount: parsed.args.value.toString(),
          from: ethers.utils.getAddress(parsed.args.from),
          to: ethers.utils.getAddress(parsed.args.to),
        });
      }

      if (seenLogs.size >= count) {
        break;
      }

      toBlock = fromBlock - 1;
    }

    const sortedLogs = Array.from(seenLogs.values())
      .sort((left, right) => {
        if (left.blockNumber !== right.blockNumber) {
          return right.blockNumber - left.blockNumber;
        }
        return right.logIndex - left.logIndex;
      })
      .slice(0, count);

    const blockNumbers = [...new Set(sortedLogs.map((log) => log.blockNumber))];
    const timestamps = new Map(
      await Promise.all(
        blockNumbers.map(async (blockNumber) => {
          const block = await this.provider.getBlock(blockNumber);
          return [blockNumber, block.timestamp] as const;
        }),
      ),
    );

    return sortedLogs.map((log) => ({
      id: `${log.hash}:${log.logIndex}`,
      hash: log.hash,
      amount: log.amount,
      amountFormatted: formatTokenAmount(log.amount, this.runtimeConfig),
      timestamp: timestamps.get(log.blockNumber) ?? 0,
      from: log.from,
      to: log.to,
      direction: log.from.toLowerCase() === normalizedAccount ? "send" : "receive",
    }));
  }

  async watchSmartAccountTransfers(onTransfer: (txHash: string) => void): Promise<() => void> {
    const account = await this.smartAccountAddress();
    const outgoingFilter = this.token.filters.Transfer(account, null);
    const incomingFilter = this.token.filters.Transfer(null, account);

    const handleLog = (from: string, to: string, _value: ethers.BigNumber, event: ethers.Event) => {
      const normalizedAccount = account.toLowerCase();
      if (from.toLowerCase() !== normalizedAccount && to.toLowerCase() !== normalizedAccount) {
        return;
      }
      if (!event.transactionHash) {
        return;
      }
      onTransfer(event.transactionHash);
    };

    this.token.on(outgoingFilter, handleLog);
    this.token.on(incomingFilter, handleLog);

    return () => {
      this.token.off(outgoingFilter, handleLog);
      this.token.off(incomingFilter, handleLog);
    };
  }

  async sendSFLUV(
    recipientRaw: string,
    amountRaw: string,
    amountUnit: AmountUnit = "wei",
  ): Promise<SendResult> {
    if (!ethers.utils.isAddress(recipientRaw)) {
      throw new Error("Invalid recipient address");
    }
    const recipient = ethers.utils.getAddress(recipientRaw);

    let amount: ethers.BigNumber;
    try {
      amount =
        amountUnit === "token"
          ? ethers.utils.parseUnits(amountRaw.trim(), this.runtimeConfig.tokenDecimals)
          : ethers.BigNumber.from(amountRaw.trim());
    } catch {
      throw new Error(
        amountUnit === "token"
          ? `Amount must be a valid ${this.runtimeConfig.tokenSymbol} number with up to ${this.runtimeConfig.tokenDecimals} decimals`
          : "Amount must be a valid integer in wei",
      );
    }
    if (amount.lte(0)) {
      throw new Error("Amount must be greater than zero");
    }

    const transferCallData = this.erc20.encodeFunctionData("transfer", [recipient, amount]);

    // The ERC-20 Transfer this call must emit: from us, to them, for exactly
    // this amount. It is the only thing in the receipt that tells a transfer
    // that happened from one the TokenEntryPoint absorbed, so it is what the
    // success screen is allowed to rest on.
    const sender = await this.smartAccountAddress();
    const proof: CallSuccessProof = {
      address: this.runtimeConfig.tokenAddress,
      topics: [
        ethers.utils.id("Transfer(address,address,uint256)"),
        ethers.utils.hexZeroPad(sender, 32),
        ethers.utils.hexZeroPad(recipient, 32),
      ],
      missingMessage:
        "This payment did not go through — nothing was sent. Check your balance and try again.",
      // Belt and braces on the 7500-for-75.00 shape of mistake: the right
      // parties for the wrong number is still not the payment that was
      // authorised.
      verifyData: (data) => {
        try {
          if (ethers.BigNumber.from(data || "0x0").eq(amount)) return null;
        } catch {
          return "This payment could not be confirmed. Check your Activity before trying again.";
        }
        return "This payment went through for a different amount than requested. Check your Activity before trying again.";
      },
    };

    return this.submitAccountContractCall(this.runtimeConfig.tokenAddress, transferCallData, proof);
  }
}

export async function createSmartWalletServiceFromSigner(
  signer: ethers.Signer,
  config: AppClientConfig,
  selectedCandidateKey?: string,
  getAccessToken?: () => Promise<string | null>,
  options?: { forceRefresh?: boolean },
): Promise<{ service: SmartWalletService; discovery: RouteDiscovery }> {
  const ownerAddress = ethers.utils.getAddress(await signer.getAddress());
  const provider = new ethers.providers.JsonRpcProvider(config.rpcURL, {
    chainId: config.activeChainId,
    name: config.chainName,
  });

  const discovery = await discoverRoutesForOwner(ownerAddress, config, provider, options);
  const resolvedKey = selectedCandidateKey ?? discovery.selectedCandidateKey;
  const candidate =
    discovery.candidates.find((item) => item.key === resolvedKey) ??
    discovery.candidates.find((item) => item.key === discovery.selectedCandidateKey) ??
    discovery.candidates[0] ??
    {
      key: candidateKey(0),
      smartIndex: 0,
      accountAddress: ethers.constants.AddressZero,
      deployed: false,
      tokenBalanceRaw: ethers.constants.Zero,
      tokenBalance: "0",
    };

  return {
    service: new SmartWalletService(
      signer,
      ownerAddress,
      config,
      config.wallet,
      candidate.smartIndex,
      getAccessToken,
      candidate.accountAddress,
    ),
    discovery: {
      ...discovery,
      selectedCandidateKey: candidate.key,
    },
  };
}

export async function createSmartWalletServiceForIndex(
  signer: ethers.Signer,
  config: AppClientConfig,
  smartIndex: number,
  getAccessToken?: () => Promise<string | null>,
  smartAccountAddress?: string,
): Promise<SmartWalletService> {
  const ownerAddress = ethers.utils.getAddress(await signer.getAddress());
  return new SmartWalletService(
    signer,
    ownerAddress,
    config,
    config.wallet,
    smartIndex,
    getAccessToken,
    smartAccountAddress,
  );
}
