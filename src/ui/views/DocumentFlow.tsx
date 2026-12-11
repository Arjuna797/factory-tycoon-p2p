import { useMemo, useState, type CSSProperties } from 'react';
import { ReactFlow, Background, Controls, Handle, Position, MarkerType, type Node, type Edge, type NodeProps } from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { documentFlow, type FlowNode } from '@/domain/tables/documentFlow';
import { docColors } from '@/config/palette';
import { Modal } from '../common/Modal';
import { Field, SelectF4 } from '../common/Form';
import { DocChip } from '../common/Chips';
import { useG } from '../hooks';
import { useUi } from '@/state/uiStore';
import { openTransaction } from '../actions';
import { vendorName } from '../transactions/shared';

type FlowData = { n: FlowNode };

function DocNode({ data }: NodeProps<Node<FlowData>>) {
  const n = data.n;
  return (
    <div className="flow-node" style={{ '--c': docColors[n.kind] } as CSSProperties} onClick={() => openTransaction(n.tcode)} title={`Open ${n.tcode}`}>
      <Handle type="target" position={Position.Left} style={{ background: docColors[n.kind], border: 0 }} />
      <div className="k">{n.title}</div>
      <div className="n">{n.number}</div>
      <div className="m">{n.date} · {n.amount}</div>
      <div className="m">{n.status}</div>
      <Handle type="source" position={Position.Right} style={{ background: docColors[n.kind], border: 0 }} />
    </div>
  );
}
const nodeTypes = { doc: DocNode };

export function DocumentFlowView() {
  const g = useG((x) => x);
  const param = useUi((s) => s.viewParam);
  const close = () => useUi.getState().openView(null);
  const [po, setPo] = useState(param ?? g.story.storyPo ?? g.pos[g.pos.length - 1]?.number ?? '');
  const flow = useMemo(() => documentFlow(g, po), [g, po]);
  const { nodes, edges } = useMemo(() => {
    const perCol = new Map<number, number>();
    const nodes: Node<FlowData>[] = flow.nodes.map((n) => {
      const row = perCol.get(n.column) ?? 0;
      perCol.set(n.column, row + 1);
      return { id: n.id, type: 'doc', position: { x: n.column * 250, y: row * 130 }, data: { n } };
    });
    const edges: Edge[] = flow.edges.map((e, i) => {
      const to = flow.nodes.find((n) => n.id === e.to);
      const c = to ? docColors[to.kind] : '#3B82F6';
      return { id: `e${i}`, source: e.from, target: e.to, animated: true, style: { stroke: c, strokeWidth: 1.6 }, markerEnd: { type: MarkerType.ArrowClosed, color: c } };
    });
    return { nodes, edges };
  }, [flow]);
  return (
    <Modal title="Document Flow" onClose={close} size="wide" headExtra={<div style={{ display: 'flex', gap: 6 }}>{(['PR', 'RFQ', 'PO', 'GR', 'QI', 'INV', 'PAY'] as const).map((k) => <DocChip key={k} kind={k}>{k}</DocChip>)}</div>}>
      <div className="form-grid" style={{ marginBottom: 12 }}>
        <Field label="Purchasing document" tech="EBELN">{(id) => <SelectF4 id={id} value={po} onChange={setPo} placeholder="(select)" options={[...g.pos].reverse().map((p) => ({ value: p.number, label: `${vendorName(g, p.vendor)} · ${p.items[0].material}` }))} />}</Field>
      </div>
      <div className="surface" style={{ height: 520 }}>
        {nodes.length ? (
          <ReactFlow nodes={nodes} edges={edges} nodeTypes={nodeTypes} fitView proOptions={{ hideAttribution: true }} nodesDraggable minZoom={0.3}>
            <Background color="#1e2b3a" gap={22} />
            <Controls showInteractive={false} />
          </ReactFlow>
        ) : (
          <div className="empty">No purchase order yet — the flow appears once you create one.</div>
        )}
      </div>
      <p className="muted" style={{ fontSize: 12.5 }}>Click any node to open its transaction. Every document of this PO is linked left → right: PR → RFQ → PO → GR → Inspection → Invoice → Payment.</p>
    </Modal>
  );
}
