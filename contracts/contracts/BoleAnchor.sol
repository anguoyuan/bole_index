// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title BoleAnchor — append-only anchor for the Bole Index (伯乐指数) vote log.
/// @notice Each batch of the log is stored on IPFS; this contract records its
///         Merkle root, sequence range, IPFS CID and the block time.
///
///         Guarantees, enforced by the absence of code:
///           - no owner, no admin, no proxy, no upgrade path;
///           - no function modifies or deletes an anchored batch;
///           - batches must extend the log without gaps or overlaps.
///
///         Publishers (the participating universities and institutions) may
///         only append. The publisher set changes by majority vote of the
///         current publishers; that power cannot touch existing records.
contract BoleAnchor {
    struct Batch {
        bytes32 root;
        uint64 fromSeq;
        uint64 toSeq;
        uint64 timestamp;
        address publisher;
        string cid;
    }

    struct Proposal {
        address target;
        bool add;
        bool executed;
        address[] approvers;
    }

    /// sha256 of the canonical genesis document: the rules this log follows.
    bytes32 public immutable genesisHash;

    Batch[] private _batches;
    mapping(address => bool) public isPublisher;
    uint256 public publisherCount;

    Proposal[] private _proposals;
    mapping(uint256 => mapping(address => bool)) public hasApproved;

    event BatchAnchored(
        uint256 indexed index, bytes32 indexed root, uint64 fromSeq, uint64 toSeq, string cid, address indexed publisher
    );
    event PublisherProposed(uint256 indexed id, address indexed target, bool add, address proposer);
    event PublisherApproved(uint256 indexed id, address indexed approver);
    event PublisherAdded(address indexed account);
    event PublisherRemoved(address indexed account);

    error NotPublisher();
    error SeqGap(uint64 expected, uint64 got);
    error BadRange();
    error BadCid();
    error EmptyRoot();
    error NoSuchProposal();
    error AlreadyApproved();
    error AlreadyExecuted();
    error InvalidTarget();

    modifier onlyPublisher() {
        if (!isPublisher[msg.sender]) revert NotPublisher();
        _;
    }

    constructor(bytes32 genesisHash_, address[] memory publishers) {
        genesisHash = genesisHash_;
        for (uint256 i = 0; i < publishers.length; i++) {
            _addPublisher(publishers[i]);
        }
        if (publisherCount == 0) revert InvalidTarget();
    }

    // ---------------------------------------------------------------- batches

    function anchor(bytes32 root, uint64 fromSeq, uint64 toSeq, string calldata cid) external onlyPublisher {
        uint64 expected = nextSeq();
        if (fromSeq != expected) revert SeqGap(expected, fromSeq);
        if (toSeq < fromSeq) revert BadRange();
        if (root == bytes32(0)) revert EmptyRoot();
        uint256 len = bytes(cid).length;
        if (len == 0 || len > 128) revert BadCid();

        _batches.push(Batch(root, fromSeq, toSeq, uint64(block.timestamp), msg.sender, cid));
        emit BatchAnchored(_batches.length - 1, root, fromSeq, toSeq, cid, msg.sender);
    }

    function nextSeq() public view returns (uint64) {
        uint256 n = _batches.length;
        return n == 0 ? 0 : _batches[n - 1].toSeq + 1;
    }

    function batchCount() external view returns (uint256) {
        return _batches.length;
    }

    function getBatch(uint256 index) external view returns (Batch memory) {
        return _batches[index];
    }

    // ------------------------------------------------------------- publishers

    function propose(address target, bool add) external onlyPublisher returns (uint256 id) {
        if (target == address(0) || isPublisher[target] == add) revert InvalidTarget();
        _proposals.push();
        id = _proposals.length - 1;
        Proposal storage p = _proposals[id];
        p.target = target;
        p.add = add;
        emit PublisherProposed(id, target, add, msg.sender);
        _approve(id);
    }

    function approve(uint256 id) external onlyPublisher {
        if (id >= _proposals.length) revert NoSuchProposal();
        _approve(id);
    }

    function proposalCount() external view returns (uint256) {
        return _proposals.length;
    }

    function getProposal(uint256 id) external view returns (Proposal memory) {
        return _proposals[id];
    }

    function _approve(uint256 id) private {
        Proposal storage p = _proposals[id];
        if (p.executed) revert AlreadyExecuted();
        if (hasApproved[id][msg.sender]) revert AlreadyApproved();
        hasApproved[id][msg.sender] = true;
        p.approvers.push(msg.sender);
        emit PublisherApproved(id, msg.sender);

        // Count only approvers who are still publishers; strict majority required.
        uint256 live = 0;
        for (uint256 i = 0; i < p.approvers.length; i++) {
            if (isPublisher[p.approvers[i]]) live++;
        }
        if (live * 2 <= publisherCount) return;

        p.executed = true;
        if (p.add) {
            if (!isPublisher[p.target]) _addPublisher(p.target);
        } else if (isPublisher[p.target] && publisherCount > 1) {
            isPublisher[p.target] = false;
            publisherCount--;
            emit PublisherRemoved(p.target);
        }
    }

    function _addPublisher(address a) private {
        if (a == address(0) || isPublisher[a]) revert InvalidTarget();
        isPublisher[a] = true;
        publisherCount++;
        emit PublisherAdded(a);
    }
}
