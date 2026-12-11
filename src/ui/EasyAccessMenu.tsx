import { useState } from 'react';
import { buildMenuTree, type MenuNode } from '@/domain/transactions/registry';
import { isUnlocked } from '@/domain/transactions/unlocks';
import { openTransaction } from './actions';
import { useG } from './hooks';
import { Icon } from './common/Icon';

const tree = buildMenuTree();

function Node({ node, depth, open, toggle }: { node: MenuNode; depth: number; open: Set<string>; toggle: (k: string) => void }) {
  const mode = useG((g) => g.mode);
  const chapter = useG((g) => g.story.chapter);
  const key = `${depth}:${node.label}`;
  if (node.tcode) {
    const locked = !isUnlocked(node.tcode, mode, chapter);
    return (
      <li>
        <button className={`node leaf ${locked ? 'locked' : ''}`} onClick={() => openTransaction(node.tcode!)} title={locked ? 'Locked — unlocks in a later chapter' : node.label}>
          {locked ? <Icon name="lock" size={12} /> : <Icon name="doc" size={12} />}
          <span className="mono">{node.tcode}</span>
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{node.label.split(' — ')[1]}</span>
        </button>
      </li>
    );
  }
  const isOpen = open.has(key);
  return (
    <li>
      <button className="node" aria-expanded={isOpen} onClick={() => toggle(key)}>
        <Icon name={isOpen ? 'down' : 'right'} size={12} />
        <Icon name="folder" size={13} />
        {node.label}
      </button>
      {isOpen && (
        <ul>
          {node.children.map((c) => (
            <Node key={c.label} node={c} depth={depth + 1} open={open} toggle={toggle} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function EasyAccessMenu() {
  const [open, setOpen] = useState<Set<string>>(new Set(['0:Logistics', '1:Materials Management', '2:Purchasing']));
  const toggle = (k: string) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(k)) n.delete(k);
    else n.add(k);
    return n;
  });
  return (
    <nav className="tree" aria-label="SAP Easy Access menu" data-tour="easy-access">
      <ul>
        {tree.map((n) => (
          <Node key={n.label} node={n} depth={0} open={open} toggle={toggle} />
        ))}
      </ul>
    </nav>
  );
}
