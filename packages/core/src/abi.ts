/** ABI of contracts/contracts/BoleAnchor.sol (the subset clients use). */
export const boleAnchorAbi = [
  {
    type: 'function',
    name: 'anchor',
    stateMutability: 'nonpayable',
    inputs: [
      { name: 'root', type: 'bytes32' },
      { name: 'fromSeq', type: 'uint64' },
      { name: 'toSeq', type: 'uint64' },
      { name: 'cid', type: 'string' },
    ],
    outputs: [],
  },
  { type: 'function', name: 'batchCount', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] },
  { type: 'function', name: 'nextSeq', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint64' }] },
  { type: 'function', name: 'genesisHash', stateMutability: 'view', inputs: [], outputs: [{ type: 'bytes32' }] },
  {
    type: 'function',
    name: 'isPublisher',
    stateMutability: 'view',
    inputs: [{ name: 'account', type: 'address' }],
    outputs: [{ type: 'bool' }],
  },
  {
    type: 'function',
    name: 'getBatch',
    stateMutability: 'view',
    inputs: [{ name: 'index', type: 'uint256' }],
    outputs: [
      {
        type: 'tuple',
        components: [
          { name: 'root', type: 'bytes32' },
          { name: 'fromSeq', type: 'uint64' },
          { name: 'toSeq', type: 'uint64' },
          { name: 'timestamp', type: 'uint64' },
          { name: 'publisher', type: 'address' },
          { name: 'cid', type: 'string' },
        ],
      },
    ],
  },
  {
    type: 'event',
    name: 'BatchAnchored',
    inputs: [
      { name: 'index', type: 'uint256', indexed: true },
      { name: 'root', type: 'bytes32', indexed: true },
      { name: 'fromSeq', type: 'uint64', indexed: false },
      { name: 'toSeq', type: 'uint64', indexed: false },
      { name: 'cid', type: 'string', indexed: false },
      { name: 'publisher', type: 'address', indexed: true },
    ],
  },
] as const;
