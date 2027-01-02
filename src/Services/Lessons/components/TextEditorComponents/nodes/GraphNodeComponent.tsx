import type { DesmosCalculator, GraphComponentProps } from './GraphNodeComponent.type';
import { Box, Typography } from '@mui/material';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import { useLexicalNodeSelection } from '@lexical/react/useLexicalNodeSelection';
import { mergeRegister } from '@lexical/utils';
import { $getNodeByKey, $getSelection, $isNodeSelection, CLICK_COMMAND, COMMAND_PRIORITY_LOW, KEY_DELETE_COMMAND } from "lexical";
import { $isGraphNode } from './graphNode.tsx';
import { createDebugger, DebugSeverity } from '@/Assets/debugUtils';
const logger = createDebugger('GraphNodeComponent');

export default function GraphComponent({
  nodeKey,
}: GraphComponentProps) {
  const [editor] = useLexicalComposerContext();
  const graphRef = useRef<HTMLDivElement>(null);
  const calculatorElementRef = useRef<HTMLDivElement>(null);
  const [isSelected, setSelected, clearSelection] = useLexicalNodeSelection(nodeKey);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');

  const onDelete = useCallback(
    (event: KeyboardEvent) => {
      if (isSelected && $isNodeSelection($getSelection())) {
        event.preventDefault();
        editor.update(() => {
          const node = $getNodeByKey(nodeKey);
          if ($isGraphNode(node)) {
            node.remove();
          }
        });
      }
      return false;
    },
    [editor, isSelected, nodeKey]
  );

  useEffect(() => {
    return mergeRegister(
      editor.registerCommand<MouseEvent>(
        CLICK_COMMAND,
        (event) => {
          if (graphRef.current && graphRef.current.contains(event.target as Node)) {
            if (!event.shiftKey) {
              clearSelection();
            }
            setSelected(true);
            return true;
          }
          return false;
        },
        COMMAND_PRIORITY_LOW
      ),
      editor.registerCommand(
        KEY_DELETE_COMMAND,
        onDelete,
        COMMAND_PRIORITY_LOW
      )
    );
  }, [clearSelection, editor, onDelete, setSelected]);

  useEffect(() => {
    const element = calculatorElementRef.current;
    if (!element) {
      return;
    }

    let isMounted = true;
    let calculator: DesmosCalculator | undefined;

    const initializeCalculator = async () => {
      try {
        const { default: desmos } = await import('desmos');
        if (!isMounted) {
          return;
        }
        calculator = desmos.GraphingCalculator(element);
        calculator.setExpression({ id: 'graph1', latex: 'y=x^2' });
        setStatus('ready');
      } catch (error) {
        if (isMounted) {
          setStatus('error');
        }

        logger.logEventForDebug(DebugSeverity.DANGER, 'Log:', error);
      }
    };

    void initializeCalculator();

    return () => {
      isMounted = false;
      calculator?.destroy();
    };
  }, []);

  return (
    <Box
      ref={graphRef}
      className="calculator-desmos"
      role="group"
      aria-label="Графический калькулятор"
      sx={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'divider',
        borderRadius: 1,
        minHeight: 240,
        overflow: 'hidden',
      }}
    >
      <Box ref={calculatorElementRef} sx={{ position: 'absolute', inset: 0, visibility: status === 'ready' ? 'visible' : 'hidden' }} />
      {status === 'loading' && (
        <Typography color="text.secondary">Загрузка графика…</Typography>
      )}
      {status === 'error' && (
        <Typography color="error">Не удалось загрузить графический калькулятор.</Typography>
      )}
    </Box>
  );
}
