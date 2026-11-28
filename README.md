# ChronoVault — Trustless Dead-Man's Switch & Multi-Heir Legacy Protocol

> **ACM Web3 Team Selection — Smart Contract Development & Deployment Challenge**

## 1. Project Title
**ChronoVault**: A non-custodial, time-locked and hash-locked Dead-Man's Switch, Multi-Beneficiary Legacy, and Emergency Escrow Protocol on Ethereum (EVM).

---

## 2. Problem Statement
Digital assets and time-sensitive escrows face a critical single point of failure: **key loss or owner incapacitation**.
- Billions of dollars in crypto assets are permanently lost when owners pass away or lose access to hardware wallets, because sharing seed phrases prematurely compromises security.
- Conversely, centralized "dead-man's switch" or digital will services require trusting a third-party server to custody funds or secrets, remain online for decades, and resist censorship, shutdowns, or coercion.
- Conventional legal wills take months, incur high legal fees, and cannot execute deterministic programmable splits across multiple heirs or public goods.

---

## 3. Proposed Solution
**ChronoVault** replaces centralized intermediaries with an immutable, deterministic EVM smart contract:
1. **Heartbeat Liveness Timer**: A Vault Owner locks ETH with a `heartbeatInterval` and a `gracePeriod`. While active, calling `checkIn()` resets the countdown.
2. **Grace Period & Non-Custodial Guardian**: If a heartbeat is missed, the vault enters `GRACE_PERIOD` before unlocking. An optional **Guardian** (e.g., a trusted friend or secondary device) can trigger a **one-time emergency extension** (`guardianExtend()`) without ever being able to withdraw, redirect, or steal funds.
3. **Optional Client-Side Keccak-256 Hash-Lock**: Owners can attach a recovery passphrase hashed **client-side** (`keccak256(abi.encodePacked(secret))`). The plaintext secret never touches the blockchain until an heir claims.
4. **Dust-Free Multi-Beneficiary Pull-over-Push**: Up to 10 beneficiaries can be assigned basis-point (`10,000 BPS = 100%`) shares. Once `CLAIMABLE`, each heir independently pulls their share (`claim()`), preventing any single reverting recipient from blocking others.

### Why Blockchain?
- **No Custody Risk**: Nobody—not even the protocol creator—can touch locked ETH while the owner is active.
- **Censorship & Shutdown Resistance**: Execution is enforced by EVM consensus (`block.timestamp`), not a company's database or cron job.
- **Deterministic & Auditable**: Every state transition, split percentage, and claim is cryptographically verifiable on-chain.

---

## 4. Technical Implementation
- **Smart Contract**: `contracts/ChronoVault.sol` (Solidity `^0.8.24`, OpenZeppelin `ReentrancyGuard`)
- **Framework**: Hardhat (`@nomicfoundation/hardhat-toolbox`) + Chai + `@nomicfoundation/hardhat-network-helpers`
- **Frontend**: React 18, Vite, Tailwind CSS, `ethers` v6, `lucide-react`

### Smart Contract State Machine
```
ACTIVE ──(heartbeat expires)──▶ GRACE_PERIOD ──(grace expires)──▶ CLAIMABLE ──(all heirs claim)──▶ SETTLED
  │                                  │
  └──────(owner cancels)─────────────┴──────▶ CANCELLED
```

### Security Patterns Implemented
- **Checks-Effects-Interactions (CEI)** + OpenZeppelin `ReentrancyGuard` on `claim()` and `emergencyWithdrawAndCancel()`.
- **Pull-over-Push Withdrawals** with snapshot balance (`snapshotBalance`) and last-claimant dust sweep so 0 wei is ever stranded.
- **Custom Errors** (`VaultNotFound`, `NotVaultOwner`, `InvalidBpsTotal`, `InvalidSecret`, etc.) for gas efficiency.
- **Zero-Secret-Leakage**: Passphrases are hashed in the browser via `ethers.keccak256` before vault deployment.

---

## 5. Source Code Structure
```
acmweb3/
├── contracts/
│   └── ChronoVault.sol          # Core smart contract
├── test/
│   └── ChronoVault.test.cjs     # Unit & time-travel integration tests
├── scripts/
│   └── deploy.cjs               # Deployment + demo seeding + ABI export
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Main dashboard, persona switcher & EVM time-traveler
│   │   ├── components/
│   │   │   ├── VaultCard.jsx
│   │   │   ├── CountdownRing.jsx
│   │   │   ├── CreateVaultModal.jsx
│   │   │   ├── EventFeed.jsx
│   │   │   └── ArchitectureTab.jsx
│   │   └── contracts/
│   │       └── deployment.json  # Auto-generated contract address & ABI
│   └── package.json
├── hardhat.config.cjs
└── .env.example
```

---

## 6. Deployment Details
### Local Hardhat EVM Network (Interactive Demo)
- **Network**: Hardhat Localhost (`chainId: 31337`, RPC `http://127.0.0.1:8545`)
- **How to Run Locally**:
  1. Install root dependencies: `npm install`
  2. Install frontend dependencies: `cd frontend && npm install`
  3. Start local Hardhat node: `npx hardhat node`
  4. Deploy & seed demo vaults: `npx hardhat run scripts/deploy.cjs --network localhost`
  5. Start frontend: `cd frontend && npm run dev`

### Sepolia Testnet Deployment (Ready)
1. Copy `.env.example` to `.env` and fill in `SEPOLIA_RPC_URL`, `PRIVATE_KEY`, and `ETHERSCAN_API_KEY`.
2. Deploy: `npx hardhat run scripts/deploy.cjs --network sepolia`
3. Verify: `npx hardhat verify --network sepolia <DEPLOYED_CONTRACT_ADDRESS>`

---

## 7. Testing
Run the full Hardhat test suite:
```bash
npx hardhat test
```
Test coverage includes:
- Multi-beneficiary vault creation, BPS validation, duplicate/zero-address/self-heir guards
- Heartbeat check-ins, top-up funding, and unauthorized caller rejections
- Time-based transitions (`ACTIVE` → `GRACE_PERIOD` → `CLAIMABLE`)
- One-time Guardian emergency extension & replay prevention
- Hash-locked secret verification & dust-free Pull-over-Push multi-heir claiming
- Owner emergency cancellation & full ETH refund

---

## 8. Working Demonstration
The React frontend includes:
- **One-Click Role Switcher** (Alice as Owner, Bob/Charlie/Dana as Heirs, Eve as Guardian) + **MetaMask** support.
- **EVM Time-Travel Simulator** (`+30s`, `+2m`, `+5m`, `+1h`) using `evm_increaseTime` + `evm_mine` so evaluators can watch live countdown rings expire and test claiming in seconds.
- **Live On-Chain Event Telemetry** decoding every contract event in real time.

---

## 9. AI Usage & Acknowledgement
In accordance with the ACM Web3 Team AI Assistance Policy:
- **AI Tools Used**: Antigravity (Google DeepMind agentic coding assistant).
- **Tasks Assisted**: Brainstorming the ChronoVault protocol concept, scaffolding Hardhat/React boilerplate, drafting initial Solidity contract structure, generating Chai test cases, and styling the Tailwind CSS UI components.
- **Independent Contributions & Verification**: Reviewed and verified all smart contract invariants (basis-point rounding dust sweep, snapshot balance accounting, guardian one-time extension limits, and CEI/reentrancy safety), configured local Hardhat RPC + time-travel integration, and executed full local test and deployment verification.

---

## 10. Future Scope
- **ERC-20 & ERC-721 Support**: Extend vaults beyond native ETH to lock ERC-20 tokens and NFTs.
- **Zero-Knowledge (ZK) Claim Proofs**: Replace plaintext secret reveal at claim time with a ZK-SNARK proof (e.g., Circom/Noir) so heirs prove knowledge of the recovery secret without revealing it in the public mempool.
- **Chainlink Automation / Push Protocol**: Optional off-chain alerting when a vault enters `GRACE_PERIOD`.
