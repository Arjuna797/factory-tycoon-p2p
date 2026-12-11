import { useMemo, type CSSProperties } from 'react';
import { ReactFlow, Background, Controls, Handle, Position, MarkerType, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { tableMeta, tablesByTcode } from '@/domain/tables/projections';
import { docColors } from '@/config/palette';
import { registry } from '@/domain/transactions/registry';
import { Modal } from '../common/Modal';
import { useUi } from '@/state/uiStore';

const layout: Record<string, [number, number]> = {
  MARA: [0, 0], MARC: [0, 1], MARD: [0, 2], MCHA: [0, 3], MBEW: [0, 4], MCHB: [0, 5],
  BUT000: [1, 0], LFA1: [1, 1], LFB1: [1, 2], LFM1: [1, 3], EINA: [1, 4], EINE: [1, 5], EORD: [1, 6],
  EBAN: [2, 0], EKKO: [2, 1], EKPO: [2, 2], EKET: [2, 3], EKBE: [2, 4], RESB: [2, 5],
  MATDOC: [3, 1], QALS: [3, 2], QAVE: [3, 3], ESSR: [3, 4], MSLB: [3, 5],
  RBKP: [4, 1], RSEG: [4, 2], BKPF: [4, 3], ACDOCA: [4, 4], BSIK: [4, 5],
  REGUH: [5, 2], REGUP: [5, 3], BSAK: [5, 4],
};

const rels: [string, string, string][] = [
  ['MARA', 'MARC', 'plant data'], ['MARC', 'MARD', 'sloc stock'], ['MARA', 'MCHA', 'batches'], ['MARA', 'MBEW', 'valuation'], ['MCHA', 'MCHB', 'batch stock'],
  ['BUT000', 'LFA1', 'supplier role'], ['LFA1', 'LFB1', 'company code'], ['LFA1', 'LFM1', 'purch. org'], ['LFA1', 'EINA', 'info records'], ['MARA', 'EINA', 'info records'], ['EINA', 'EINE', 'conditions'], ['MARA', 'EORD', 'source list'],
  ['MARA', 'EBAN', 'requested in'], ['EBAN', 'EKPO', 'converted to'], ['LFA1', 'EKKO', 'supplies'], ['EKKO', 'EKPO', 'items'], ['EKPO', 'EKET', 'schedule lines'], ['EKPO', 'EKBE', 'PO history'], ['EKPO', 'RESB', 'components'],
  ['EKPO', 'MATDOC', 'goods movements'], ['MATDOC', 'QALS', 'inspection lot'], ['QALS', 'QAVE', 'usage decision'], ['EKPO', 'ESSR', 'service entry'], ['RESB', 'MSLB', 'special stock O'],
  ['RBKP', 'RSEG', 'items'], ['RSEG', 'EKPO', 'matched to'], ['RBKP', 'BKPF', 'accounting doc'], ['BKPF', 'ACDOCA', 'journal lines'], ['ACDOCA', 'BSIK', 'open items'], ['LFA1', 'REGUH', 'payments'], ['REGUH', 'REGUP', 'paid items'], ['REGUP', 'BSAK', 'clears'],
];

type ErData = { name: string; desc: string; pulse: boolean; color: string; keys: string[] };

function ErNode({ data }: NodeProps<Node<ErData>>) {
  return (
    <div className={`er-node ${data.pulse ? 'pulse' : ''}`} style={{ '--c': data.color } as CSSProperties}>
      <Handle type="target" position={Position.Left} style={{ opacity: 0 }} />
      <div className="h"><span>{data.name}</span><span style={{ color: data.color }}>●</span></div>
      <div className="d">{data.desc}</div>
      <div className="d mono" style={{ fontSize: 10, color: '#6d8196' }}>🔑 {data.keys.join(', ')}</div>
      <Handle type="source" position={Position.Right} style={{ opacity: 0 }} />
    </div>
  );
}
const nodeTypes = { er: ErNode };

export function DataModelView() {
  const tcode = useUi((s) => s.cardTcode ?? s.tx?.tcode ?? 'MIGO');
  const close = () => useUi.getState().openView(null);
  const active = new Set(tablesByTcode[tcode] ?? []);
  const color = docColors[registry[tcode]?.doc ?? 'PO'];
  const nodes: Node<ErData>[] = useMemo(
    () => tableMeta.map((t) => ({ id: t.name, type: 'er', position: { x: (layout[t.name]?.[0] ?? 5) * 240, y: (layout[t.name]?.[1] ?? 6) * 104 }, data: { name: t.name, desc: t.description, keys: t.keys, pulse: active.has(t.name), color: active.has(t.name) ? color : docColors[t.doc ?? 'PO'] } })),
    [tcode], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const edges: Edge[] = rels.map(([a, b, l], i) => ({ id: `r${i}`, source: a, target: b, label: l, labelStyle: { fill: '#9FB0C3', fontSize: 10 }, labelBgStyle: { fill: '#0F1722' }, style: { stroke: active.has(a) && active.has(b) ? color : '#34475c', strokeWidth: active.has(a) && active.has(b) ? 2 : 1 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#34475c' } }));
  return (
    <Modal title={`Data Model — tables touched by ${tcode}`} onClose={close} size="wide">
      <div className="surface" style={{ height: 600 }}>
        <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView proOptions={{ hideAttribution: true }} minZoom={0.25}>
          <Background color="#1e2b3a" gap={22} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
      <p className="muted" style={{ fontSize: 12.5 }}>Simplified SAP table model. Tables read or written by the current T-code pulse in that document's colour. Open SE16N to see the rows your game has created.</p>
    </Modal>
  );
}
