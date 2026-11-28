import { ethers } from "ethers";

export const SANDBOX_ADDRESSES = [
  "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", // Alice (Owner)
  "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", // Bob (Primary Heir)
  "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", // Charlie (Backup Heir)
  "0x90F79bf6EB2c4f870365E785982E1f101E93b906", // Dana (Public Good)
  "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", // Eve (Guardian)
];

export function computeVaultStatus(v, nowSec) {
  if (v.cancelled) return 4; // CANCELLED
  if (v.balance === 0n && v.claimStarted) return 3; // SETTLED
  const hbDeadline = v.lastCheckIn + v.heartbeatInterval;
  if (nowSec <= hbDeadline) return 0; // ACTIVE
  const graceDeadline = hbDeadline + v.gracePeriod;
  if (nowSec <= graceDeadline) return 1; // GRACE_PERIOD
  return 2; // CLAIMABLE
}

export function createInitialSandboxState() {
  const now = Math.floor(Date.now() / 1000);
  const secretHash = ethers.keccak256(ethers.toUtf8Bytes("satoshi-2026"));

  const vaults = [
    {
      id: 2,
      title: "Research Grant Dead-Man Escrow",
      owner: SANDBOX_ADDRESSES[0],
      guardian: ethers.ZeroAddress,
      balance: ethers.parseEther("2.5"),
      snapshotBalance: 0n,
      heartbeatInterval: 120,
      gracePeriod: 45,
      lastCheckIn: now,
      secretHash: ethers.ZeroHash,
      guardianUsed: false,
      claimStarted: false,
      cancelled: false,
      claimedCount: 0,
      beneficiaries: [
        { account: SANDBOX_ADDRESSES[1], shareBps: 6000, claimed: false },
        { account: SANDBOX_ADDRESSES[3], shareBps: 4000, claimed: false },
      ],
    },
    {
      id: 1,
      title: "Cold-Storage Family Legacy",
      owner: SANDBOX_ADDRESSES[0],
      guardian: SANDBOX_ADDRESSES[4],
      balance: ethers.parseEther("5.0"),
      snapshotBalance: 0n,
      heartbeatInterval: 300,
      gracePeriod: 90,
      lastCheckIn: now,
      secretHash,
      guardianUsed: false,
      claimStarted: false,
      cancelled: false,
      claimedCount: 0,
      beneficiaries: [
        { account: SANDBOX_ADDRESSES[1], shareBps: 7000, claimed: false },
        { account: SANDBOX_ADDRESSES[2], shareBps: 2000, claimed: false },
        { account: SANDBOX_ADDRESSES[3], shareBps: 1000, claimed: false },
      ],
    },
  ];

  const balances = {
    [SANDBOX_ADDRESSES[0].toLowerCase()]: ethers.parseEther("9992.5"),
    [SANDBOX_ADDRESSES[1].toLowerCase()]: ethers.parseEther("10000.0"),
    [SANDBOX_ADDRESSES[2].toLowerCase()]: ethers.parseEther("10000.0"),
    [SANDBOX_ADDRESSES[3].toLowerCase()]: ethers.parseEther("10000.0"),
    [SANDBOX_ADDRESSES[4].toLowerCase()]: ethers.parseEther("10000.0"),
  };

  const events = [
    {
      name: "VaultCreated",
      summary: `Vault #2 "Research Grant Dead-Man Escrow" locked 2.5 ETH`,
      blockNumber: 2,
      txHash: ethers.keccak256(ethers.toUtf8Bytes("seed-tx-2")),
    },
    {
      name: "VaultCreated",
      summary: `Vault #1 "Cold-Storage Family Legacy" locked 5.0 ETH`,
      blockNumber: 1,
      txHash: ethers.keccak256(ethers.toUtf8Bytes("seed-tx-1")),
    },
  ];

  return {
    chainTimestamp: now,
    nextVaultId: 3,
    blockNumber: 3,
    vaults,
    balances,
    events,
  };
}
