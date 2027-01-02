import type desmos from 'desmos';
import type { NodeKey } from 'lexical';

export type DesmosCalculator = ReturnType<typeof desmos.GraphingCalculator>;

export interface GraphComponentProps {
  nodeKey: NodeKey;
}
