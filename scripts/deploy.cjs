const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [alice, bob, charlie, dana, eve] = await hre.ethers.getSigners();
  const network = await hre.ethers.provider.getNetwork();

  console.log(`\n🚀 Deploying ChronoVault to network: ${hre.network.name} (chainId: ${network.chainId})`);
  console.log(`   Deployer: ${alice.address}`);

  const ChronoVault = await hre.ethers.getContractFactory("ChronoVault");
  const chronoVault = await ChronoVault.deploy();
  await chronoVault.waitForDeployment();

  const contractAddress = await chronoVault.getAddress();
  console.log(`✅ ChronoVault deployed at: ${contractAddress}`);

  // Seed realistic demo vaults on local Hardhat / localhost networks
  if (network.chainId === 31337n) {
    console.log("🌱 Seeding demo vaults for local interactive preview...");

    // Vault 1: Active multi-heir vault with secret hash-lock ("satoshi-2026")
    const secretHash = hre.ethers.keccak256(hre.ethers.toUtf8Bytes("satoshi-2026"));
    const tx1 = await chronoVault.connect(alice).createVault(
      "Cold-Storage Family Legacy",
      300, // 5 min heartbeat for live demo
      90,  // 90s grace period
      eve.address,
      secretHash,
      [
        { account: bob.address, shareBps: 7000 },
        { account: charlie.address, shareBps: 2000 },
        { account: dana.address, shareBps: 1000 },
      ],
      { value: hre.ethers.parseEther("5.0") }
    );
    await tx1.wait();

    // Vault 2: Open time-lock hackathon / emergency bounty vault (no secret required)
    const tx2 = await chronoVault.connect(alice).createVault(
      "Research Grant Dead-Man Escrow",
      120, // 2 min heartbeat
      45,  // 45s grace period
      ethersZeroAddress(),
      hre.ethers.ZeroHash,
      [
        { account: bob.address, shareBps: 6000 },
        { account: dana.address, shareBps: 4000 },
      ],
      { value: hre.ethers.parseEther("2.5") }
    );
    await tx2.wait();

    console.log("✅ Seeded Vault #1 (5.0 ETH, Hash-Locked) and Vault #2 (2.5 ETH, Open Time-Lock)");
  }

  // Export ABI + deployment metadata to frontend
  const artifact = await hre.artifacts.readArtifact("ChronoVault");
  const outDir = path.join(__dirname, "..", "frontend", "src", "contracts");
  fs.mkdirSync(outDir, { recursive: true });

  const deploymentPayload = {
    address: contractAddress,
    chainId: Number(network.chainId),
    networkName: hre.network.name,
    deployedAt: new Date().toISOString(),
    abi: artifact.abi,
  };

  fs.writeFileSync(
    path.join(outDir, "deployment.json"),
    JSON.stringify(deploymentPayload, null, 2)
  );
  console.log(`📦 Wrote ABI & address to frontend/src/contracts/deployment.json\n`);
}

function ethersZeroAddress() {
  return "0x0000000000000000000000000000000000000000";
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
