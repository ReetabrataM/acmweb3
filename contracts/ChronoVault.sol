// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title ChronoVault
 * @author Reetabrata M. (ACM Web3 Team Submission)
 * @notice A trustless, non-custodial Dead-Man's Switch, Multi-Heir Legacy, and Hash-Locked Escrow Protocol.
 * @dev Implements:
 *  - Deterministic on-chain liveness state machine (ACTIVE -> GRACE_PERIOD -> CLAIMABLE -> SETTLED / CANCELLED)
 *  - Multi-beneficiary basis-point (BPS) split with dust-free Pull-over-Push claiming
 *  - Optional client-side Keccak-256 secret hash-lock for two-factor recovery
 *  - One-time non-custodial Guardian emergency extension (cannot redirect or withdraw funds)
 *  - Custom errors, ReentrancyGuard, and strict Checks-Effects-Interactions (CEI)
 */
contract ChronoVault is ReentrancyGuard {
    // =============================================================
    //                           CONSTANTS
    // =============================================================

    uint16 public constant MAX_BPS = 10_000;
    uint8 public constant MAX_BENEFICIARIES = 10;
    uint256 public constant MIN_HEARTBEAT_INTERVAL = 30 seconds;
    uint256 public constant MIN_GRACE_PERIOD = 15 seconds;

    // =============================================================
    //                            ERRORS
    // =============================================================

    error VaultNotFound(uint256 vaultId);
    error NotVaultOwner(address caller, address owner);
    error NotGuardian(address caller, address guardian);
    error NotBeneficiary(address caller);
    error ZeroDeposit();
    error InvalidTitle();
    error InvalidInterval();
    error InvalidGracePeriod();
    error InvalidBeneficiaryCount();
    error ZeroAddressBeneficiary();
    error DuplicateBeneficiary(address account);
    error OwnerCannotBeBeneficiary();
    error GuardianCannotBeOwner();
    error InvalidBpsTotal(uint256 totalBps);
    error ZeroShareBps();
    error VaultNotActiveOrGrace(VaultStatus currentStatus);
    error VaultNotClaimable(VaultStatus currentStatus);
    error GuardianAlreadyUsed();
    error InvalidSecret();
    error AlreadyClaimed(address beneficiary);
    error ClaimAlreadyStarted();
    error TransferFailed();

    // =============================================================
    //                            TYPES
    // =============================================================

    enum VaultStatus {
        ACTIVE,
        GRACE_PERIOD,
        CLAIMABLE,
        SETTLED,
        CANCELLED
    }

    struct BeneficiaryInput {
        address account;
        uint16 shareBps;
    }

    struct Beneficiary {
        address account;
        uint16 shareBps;
        bool claimed;
    }

    struct Vault {
        uint256 id;
        string title;
        address owner;
        address guardian;
        uint256 balance;
        uint256 snapshotBalance;
        uint256 heartbeatInterval;
        uint256 gracePeriod;
        uint256 lastCheckIn;
        uint256 createdAt;
        bytes32 secretHash;
        bool guardianUsed;
        bool claimStarted;
        bool cancelled;
        uint8 claimedCount;
    }

    // =============================================================
    //                           STORAGE
    // =============================================================

    uint256 public nextVaultId = 1;

    mapping(uint256 => Vault) private _vaults;
    mapping(uint256 => Beneficiary[]) private _vaultBeneficiaries;
    mapping(address => uint256[]) private _ownerVaultIds;
    mapping(address => uint256[]) private _beneficiaryVaultIds;

    // =============================================================
    //                            EVENTS
    // =============================================================

    event VaultCreated(
        uint256 indexed vaultId,
        address indexed owner,
        address indexed guardian,
        string title,
        uint256 amount,
        uint256 heartbeatInterval,
        uint256 gracePeriod,
        bool hasSecretLock
    );

    event HeartbeatCheckedIn(
        uint256 indexed vaultId,
        address indexed owner,
        uint256 timestamp,
        uint256 nextDeadline
    );

    event VaultFunded(
        uint256 indexed vaultId,
        address indexed funder,
        uint256 amount,
        uint256 newBalance
    );

    event GuardianExtended(
        uint256 indexed vaultId,
        address indexed guardian,
        uint256 newLastCheckIn
    );

    event BeneficiariesUpdated(
        uint256 indexed vaultId,
        uint256 beneficiaryCount
    );

    event BeneficiaryClaimed(
        uint256 indexed vaultId,
        address indexed beneficiary,
        uint256 amount
    );

    event VaultCancelled(
        uint256 indexed vaultId,
        address indexed owner,
        uint256 refundedAmount
    );

    // =============================================================
    //                           MODIFIERS
    // =============================================================

    modifier vaultExists(uint256 vaultId) {
        if (_vaults[vaultId].owner == address(0)) {
            revert VaultNotFound(vaultId);
        }
        _;
    }

    modifier onlyVaultOwner(uint256 vaultId) {
        if (msg.sender != _vaults[vaultId].owner) {
            revert NotVaultOwner(msg.sender, _vaults[vaultId].owner);
        }
        _;
    }

    // =============================================================
    //                        CORE FUNCTIONS
    // =============================================================

    /**
     * @notice Creates a new ChronoVault with initial ETH deposit, liveness timers, and beneficiary splits.
     * @param title Human-readable label for the vault.
     * @param heartbeatInterval Seconds of inactivity before entering the grace period.
     * @param gracePeriod Additional buffer seconds after heartbeat expires before claims unlock.
     * @param guardian Optional trusted address allowed to trigger a one-time emergency extension (or address(0)).
     * @param secretHash Optional keccak256(abi.encodePacked(secret)) hash-lock (or bytes32(0) for pure time-lock).
     * @param beneficiaries Array of beneficiary addresses and basis-point shares (must sum to 10,000).
     * @return vaultId The newly created vault identifier.
     */
    function createVault(
        string calldata title,
        uint256 heartbeatInterval,
        uint256 gracePeriod,
        address guardian,
        bytes32 secretHash,
        BeneficiaryInput[] calldata beneficiaries
    ) external payable returns (uint256 vaultId) {
        if (msg.value == 0) revert ZeroDeposit();
        if (bytes(title).length == 0 || bytes(title).length > 80) revert InvalidTitle();
        if (heartbeatInterval < MIN_HEARTBEAT_INTERVAL) revert InvalidInterval();
        if (gracePeriod < MIN_GRACE_PERIOD) revert InvalidGracePeriod();
        if (guardian == msg.sender) revert GuardianCannotBeOwner();

        vaultId = nextVaultId++;

        Vault storage v = _vaults[vaultId];
        v.id = vaultId;
        v.title = title;
        v.owner = msg.sender;
        v.guardian = guardian;
        v.balance = msg.value;
        v.heartbeatInterval = heartbeatInterval;
        v.gracePeriod = gracePeriod;
        v.lastCheckIn = block.timestamp;
        v.createdAt = block.timestamp;
        v.secretHash = secretHash;

        _setBeneficiaries(vaultId, msg.sender, beneficiaries, true);
        _ownerVaultIds[msg.sender].push(vaultId);

        emit VaultCreated(
            vaultId,
            msg.sender,
            guardian,
            title,
            msg.value,
            heartbeatInterval,
            gracePeriod,
            secretHash != bytes32(0)
        );
    }

    /**
     * @notice Owner proves liveness, resetting the heartbeat countdown.
     * @dev Allowed during ACTIVE or GRACE_PERIOD.
     */
    function checkIn(uint256 vaultId)
        external
        vaultExists(vaultId)
        onlyVaultOwner(vaultId)
    {
        VaultStatus status = getVaultStatus(vaultId);
        if (status != VaultStatus.ACTIVE && status != VaultStatus.GRACE_PERIOD) {
            revert VaultNotActiveOrGrace(status);
        }

        Vault storage v = _vaults[vaultId];
        v.lastCheckIn = block.timestamp;

        emit HeartbeatCheckedIn(
            vaultId,
            msg.sender,
            block.timestamp,
            block.timestamp + v.heartbeatInterval
        );
    }

    /**
     * @notice Adds ETH to an existing active or grace-period vault and refreshes owner check-in if caller is owner.
     */
    function fundVault(uint256 vaultId)
        external
        payable
        vaultExists(vaultId)
    {
        if (msg.value == 0) revert ZeroDeposit();
        VaultStatus status = getVaultStatus(vaultId);
        if (status != VaultStatus.ACTIVE && status != VaultStatus.GRACE_PERIOD) {
            revert VaultNotActiveOrGrace(status);
        }

        Vault storage v = _vaults[vaultId];
        v.balance += msg.value;
        if (msg.sender == v.owner) {
            v.lastCheckIn = block.timestamp;
        }

        emit VaultFunded(vaultId, msg.sender, msg.value, v.balance);
    }

    /**
     * @notice Allows the designated Guardian to extend the vault's liveness timer once in an emergency.
     */
    function guardianExtend(uint256 vaultId) external vaultExists(vaultId) {
        Vault storage v = _vaults[vaultId];
        if (msg.sender != v.guardian || v.guardian == address(0)) {
            revert NotGuardian(msg.sender, v.guardian);
        }
        if (v.guardianUsed) revert GuardianAlreadyUsed();

        VaultStatus status = getVaultStatus(vaultId);
        if (status != VaultStatus.ACTIVE && status != VaultStatus.GRACE_PERIOD) {
            revert VaultNotActiveOrGrace(status);
        }

        v.guardianUsed = true;
        v.lastCheckIn = block.timestamp;

        emit GuardianExtended(vaultId, msg.sender, block.timestamp);
    }

    /**
     * @notice Owner can update beneficiaries and splits while the vault is still ACTIVE or in GRACE_PERIOD.
     */
    function updateBeneficiaries(
        uint256 vaultId,
        BeneficiaryInput[] calldata beneficiaries
    ) external vaultExists(vaultId) onlyVaultOwner(vaultId) {
        VaultStatus status = getVaultStatus(vaultId);
        if (status != VaultStatus.ACTIVE && status != VaultStatus.GRACE_PERIOD) {
            revert VaultNotActiveOrGrace(status);
        }
        if (_vaults[vaultId].claimStarted) revert ClaimAlreadyStarted();

        _setBeneficiaries(vaultId, msg.sender, beneficiaries, false);

        emit BeneficiariesUpdated(vaultId, beneficiaries.length);
    }

    /**
     * @notice Pull-over-Push claim for an expired vault.
     * @param vaultId Target vault ID.
     * @param secret Plaintext recovery secret (pass empty string "" if vault has no secretHash).
     */
    function claim(uint256 vaultId, string calldata secret)
        external
        nonReentrant
        vaultExists(vaultId)
    {
        VaultStatus status = getVaultStatus(vaultId);
        if (status != VaultStatus.CLAIMABLE) {
            revert VaultNotClaimable(status);
        }

        Vault storage v = _vaults[vaultId];
        if (v.secretHash != bytes32(0)) {
            if (keccak256(abi.encodePacked(secret)) != v.secretHash) {
                revert InvalidSecret();
            }
        }

        Beneficiary[] storage list = _vaultBeneficiaries[vaultId];
        uint256 len = list.length;
        uint256 foundIndex = type(uint256).max;

        for (uint256 i = 0; i < len; i++) {
            if (list[i].account == msg.sender) {
                foundIndex = i;
                break;
            }
        }

        if (foundIndex == type(uint256).max) {
            revert NotBeneficiary(msg.sender);
        }
        if (list[foundIndex].claimed) {
            revert AlreadyClaimed(msg.sender);
        }

        // Snapshot initial balance on first claim so percentage splits remain exact
        if (!v.claimStarted) {
            v.claimStarted = true;
            v.snapshotBalance = v.balance;
        }

        list[foundIndex].claimed = true;
        v.claimedCount += 1;

        uint256 payout;
        if (v.claimedCount == len) {
            // Last beneficiary receives remaining balance to prevent any wei rounding dust
            payout = v.balance;
        } else {
            payout = (v.snapshotBalance * list[foundIndex].shareBps) / MAX_BPS;
        }

        v.balance -= payout;

        (bool ok, ) = payable(msg.sender).call{value: payout}("");
        if (!ok) revert TransferFailed();

        emit BeneficiaryClaimed(vaultId, msg.sender, payout);
    }

    /**
     * @notice Owner can cancel the vault and withdraw all ETH while ACTIVE or in GRACE_PERIOD.
     */
    function emergencyWithdrawAndCancel(uint256 vaultId)
        external
        nonReentrant
        vaultExists(vaultId)
        onlyVaultOwner(vaultId)
    {
        VaultStatus status = getVaultStatus(vaultId);
        if (status != VaultStatus.ACTIVE && status != VaultStatus.GRACE_PERIOD) {
            revert VaultNotActiveOrGrace(status);
        }

        Vault storage v = _vaults[vaultId];
        uint256 refund = v.balance;
        v.balance = 0;
        v.cancelled = true;

        (bool ok, ) = payable(msg.sender).call{value: refund}("");
        if (!ok) revert TransferFailed();

        emit VaultCancelled(vaultId, msg.sender, refund);
    }

    // =============================================================
    //                        VIEW FUNCTIONS
    // =============================================================

    function getVaultStatus(uint256 vaultId)
        public
        view
        vaultExists(vaultId)
        returns (VaultStatus)
    {
        Vault storage v = _vaults[vaultId];
        if (v.cancelled) return VaultStatus.CANCELLED;
        if (v.balance == 0 && v.claimStarted) return VaultStatus.SETTLED;

        uint256 heartbeatDeadline = v.lastCheckIn + v.heartbeatInterval;
        if (block.timestamp <= heartbeatDeadline) {
            return VaultStatus.ACTIVE;
        }

        uint256 graceDeadline = heartbeatDeadline + v.gracePeriod;
        if (block.timestamp <= graceDeadline) {
            return VaultStatus.GRACE_PERIOD;
        }

        return VaultStatus.CLAIMABLE;
    }

    function getVault(uint256 vaultId)
        external
        view
        vaultExists(vaultId)
        returns (Vault memory vaultData, VaultStatus status)
    {
        return (_vaults[vaultId], getVaultStatus(vaultId));
    }

    function getBeneficiaries(uint256 vaultId)
        external
        view
        vaultExists(vaultId)
        returns (Beneficiary[] memory)
    {
        return _vaultBeneficiaries[vaultId];
    }

    function getVaultsByOwner(address owner)
        external
        view
        returns (uint256[] memory)
    {
        return _ownerVaultIds[owner];
    }

    function getVaultsByBeneficiary(address beneficiary)
        external
        view
        returns (uint256[] memory)
    {
        return _beneficiaryVaultIds[beneficiary];
    }

    function getTotalVaults() external view returns (uint256) {
        return nextVaultId - 1;
    }

    // =============================================================
    //                       INTERNAL HELPERS
    // =============================================================

    function _setBeneficiaries(
        uint256 vaultId,
        address owner,
        BeneficiaryInput[] calldata inputs,
        bool isInitial
    ) internal {
        uint256 len = inputs.length;
        if (len == 0 || len > MAX_BENEFICIARIES) {
            revert InvalidBeneficiaryCount();
        }

        if (!isInitial) {
            delete _vaultBeneficiaries[vaultId];
        }

        uint256 totalBps = 0;
        for (uint256 i = 0; i < len; i++) {
            address account = inputs[i].account;
            uint16 shareBps = inputs[i].shareBps;

            if (account == address(0)) revert ZeroAddressBeneficiary();
            if (account == owner) revert OwnerCannotBeBeneficiary();
            if (shareBps == 0) revert ZeroShareBps();

            for (uint256 j = 0; j < i; j++) {
                if (inputs[j].account == account) {
                    revert DuplicateBeneficiary(account);
                }
            }

            totalBps += shareBps;
            _vaultBeneficiaries[vaultId].push(
                Beneficiary({
                    account: account,
                    shareBps: shareBps,
                    claimed: false
                })
            );

            if (isInitial) {
                _beneficiaryVaultIds[account].push(vaultId);
            }
        }

        if (totalBps != MAX_BPS) {
            revert InvalidBpsTotal(totalBps);
        }
    }
}
