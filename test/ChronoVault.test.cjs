const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("ChronoVault Protocol", function () {
  async function deployFixture() {
    const [owner, bob, charlie, dana, guardian, stranger] = await ethers.getSigners();
    const ChronoVault = await ethers.getContractFactory("ChronoVault");
    const vault = await ChronoVault.deploy();
    await vault.waitForDeployment();
    return { vault, owner, bob, charlie, dana, guardian, stranger };
  }

  const ONE_HOUR = 3600;
  const TEN_MIN = 600;
  const SECRET = "satoshi-recovery-2026";
  const SECRET_HASH = ethers.keccak256(ethers.toUtf8Bytes(SECRET));

  describe("Vault Creation & Validation", function () {
    it("creates a multi-beneficiary vault with hash-lock and emits VaultCreated", async function () {
      const { vault, owner, bob, charlie, guardian } = await deployFixture();
      const deposit = ethers.parseEther("4.0");

      await expect(
        vault.connect(owner).createVault(
          "Cold Storage Legacy",
          ONE_HOUR,
          TEN_MIN,
          guardian.address,
          SECRET_HASH,
          [
            { account: bob.address, shareBps: 7000 },
            { account: charlie.address, shareBps: 3000 },
          ],
          { value: deposit }
        )
      )
        .to.emit(vault, "VaultCreated")
        .withArgs(1n, owner.address, guardian.address, "Cold Storage Legacy", deposit, ONE_HOUR, TEN_MIN, true);

      const [data, status] = await vault.getVault(1);
      expect(data.owner).to.equal(owner.address);
      expect(data.balance).to.equal(deposit);
      expect(status).to.equal(0n); // ACTIVE

      const beneficiaries = await vault.getBeneficiaries(1);
      expect(beneficiaries.length).to.equal(2);
      expect(beneficiaries[0].shareBps).to.equal(7000n);
      expect(beneficiaries[1].shareBps).to.equal(3000n);
    });

    it("reverts on zero deposit, invalid BPS total, duplicate beneficiary, or owner as beneficiary", async function () {
      const { vault, owner, bob, charlie } = await deployFixture();

      await expect(
        vault.createVault("Empty", ONE_HOUR, TEN_MIN, ethers.ZeroAddress, ethers.ZeroHash, [
          { account: bob.address, shareBps: 10000 },
        ])
      ).to.be.revertedWithCustomError(vault, "ZeroDeposit");

      await expect(
        vault.createVault(
          "Bad BPS",
          ONE_HOUR,
          TEN_MIN,
          ethers.ZeroAddress,
          ethers.ZeroHash,
          [
            { account: bob.address, shareBps: 6000 },
            { account: charlie.address, shareBps: 3000 },
          ],
          { value: ethers.parseEther("1") }
        )
      ).to.be.revertedWithCustomError(vault, "InvalidBpsTotal");

      await expect(
        vault.createVault(
          "Duplicate",
          ONE_HOUR,
          TEN_MIN,
          ethers.ZeroAddress,
          ethers.ZeroHash,
          [
            { account: bob.address, shareBps: 5000 },
            { account: bob.address, shareBps: 5000 },
          ],
          { value: ethers.parseEther("1") }
        )
      ).to.be.revertedWithCustomError(vault, "DuplicateBeneficiary");

      await expect(
        vault.createVault(
          "Self Heir",
          ONE_HOUR,
          TEN_MIN,
          ethers.ZeroAddress,
          ethers.ZeroHash,
          [{ account: owner.address, shareBps: 10000 }],
          { value: ethers.parseEther("1") }
        )
      ).to.be.revertedWithCustomError(vault, "OwnerCannotBeBeneficiary");
    });
  });

  describe("Heartbeat, Funding & Guardian Extension", function () {
    it("resets countdown on checkIn and transitions through GRACE_PERIOD to CLAIMABLE", async function () {
      const { vault, owner, bob, guardian } = await deployFixture();
      await vault.connect(owner).createVault(
        "Heartbeat Test",
        ONE_HOUR,
        TEN_MIN,
        guardian.address,
        ethers.ZeroHash,
        [{ account: bob.address, shareBps: 10000 }],
        { value: ethers.parseEther("2.0") }
      );

      // Advance 50 minutes -> still ACTIVE
      await time.increase(3000);
      expect(await vault.getVaultStatus(1)).to.equal(0n); // ACTIVE

      // Owner checks in -> resets timer
      await expect(vault.connect(owner).checkIn(1)).to.emit(vault, "HeartbeatCheckedIn");

      // Advance 61 minutes -> GRACE_PERIOD
      await time.increase(3660);
      expect(await vault.getVaultStatus(1)).to.equal(1n); // GRACE_PERIOD

      // Guardian uses one-time emergency extension -> back to ACTIVE!
      await expect(vault.connect(guardian).guardianExtend(1)).to.emit(vault, "GuardianExtended");
      expect(await vault.getVaultStatus(1)).to.equal(0n); // ACTIVE

      // Guardian cannot use extension a second time
      await expect(vault.connect(guardian).guardianExtend(1)).to.be.revertedWithCustomError(
        vault,
        "GuardianAlreadyUsed"
      );

      // Advance past heartbeat + grace -> CLAIMABLE
      await time.increase(ONE_HOUR + TEN_MIN + 5);
      expect(await vault.getVaultStatus(1)).to.equal(2n); // CLAIMABLE
    });

    it("allows top-up funding and rejects non-owner check-in", async function () {
      const { vault, owner, bob, stranger } = await deployFixture();
      await vault.connect(owner).createVault(
        "Topup Vault",
        ONE_HOUR,
        TEN_MIN,
        ethers.ZeroAddress,
        ethers.ZeroHash,
        [{ account: bob.address, shareBps: 10000 }],
        { value: ethers.parseEther("1.0") }
      );

      await expect(vault.connect(stranger).checkIn(1)).to.be.revertedWithCustomError(
        vault,
        "NotVaultOwner"
      );

      await expect(
        vault.connect(stranger).fundVault(1, { value: ethers.parseEther("0.5") })
      )
        .to.emit(vault, "VaultFunded")
        .withArgs(1n, stranger.address, ethers.parseEther("0.5"), ethers.parseEther("1.5"));
    });
  });

  describe("Pull-over-Push Claiming & Secret Hash-Lock", function () {
    it("enforces secret hash-lock and distributes exact BPS shares with zero wei dust", async function () {
      const { vault, owner, bob, charlie, dana } = await deployFixture();
      // Odd wei amount (10 wei + 1 ETH) to test rounding dust handling
      const deposit = ethers.parseEther("1.0") + 7n;

      await vault.connect(owner).createVault(
        "Multi-Heir Secret Vault",
        ONE_HOUR,
        TEN_MIN,
        ethers.ZeroAddress,
        SECRET_HASH,
        [
          { account: bob.address, shareBps: 5000 },
          { account: charlie.address, shareBps: 3333 },
          { account: dana.address, shareBps: 1667 },
        ],
        { value: deposit }
      );

      // Cannot claim while active
      await expect(vault.connect(bob).claim(1, SECRET)).to.be.revertedWithCustomError(
        vault,
        "VaultNotClaimable"
      );

      // Fast-forward past expiry
      await time.increase(ONE_HOUR + TEN_MIN + 1);

      // Wrong secret reverts
      await expect(vault.connect(bob).claim(1, "wrong-secret")).to.be.revertedWithCustomError(
        vault,
        "InvalidSecret"
      );

      // Bob claims 50%
      await expect(() => vault.connect(bob).claim(1, SECRET)).to.changeEtherBalance(
        bob,
        (deposit * 5000n) / 10000n
      );

      // Double claim reverts
      await expect(vault.connect(bob).claim(1, SECRET)).to.be.revertedWithCustomError(
        vault,
        "AlreadyClaimed"
      );

      // Charlie claims 33.33%
      await expect(() => vault.connect(charlie).claim(1, SECRET)).to.changeEtherBalance(
        charlie,
        (deposit * 3333n) / 10000n
      );

      // Dana claims remaining balance (16.67% + any rounding dust)
      const [vaultBeforeLast] = await vault.getVault(1);
      await expect(() => vault.connect(dana).claim(1, SECRET)).to.changeEtherBalance(
        dana,
        vaultBeforeLast.balance
      );

      // Vault is now SETTLED with 0 balance
      const [vaultAfter, statusAfter] = await vault.getVault(1);
      expect(vaultAfter.balance).to.equal(0n);
      expect(statusAfter).to.equal(3n); // SETTLED
    });
  });

  describe("Emergency Withdraw & Cancel", function () {
    it("allows owner to cancel and recover full ETH before expiry", async function () {
      const { vault, owner, bob } = await deployFixture();
      const deposit = ethers.parseEther("3.0");

      await vault.connect(owner).createVault(
        "Cancellable Vault",
        ONE_HOUR,
        TEN_MIN,
        ethers.ZeroAddress,
        ethers.ZeroHash,
        [{ account: bob.address, shareBps: 10000 }],
        { value: deposit }
      );

      await expect(() =>
        vault.connect(owner).emergencyWithdrawAndCancel(1)
      ).to.changeEtherBalance(owner, deposit);

      expect(await vault.getVaultStatus(1)).to.equal(4n); // CANCELLED
    });
  });
});
