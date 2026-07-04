import { Handle, Position, NodeResizer } from '@xyflow/react';
import { Send, Database, GitBranch, RefreshCw, Key, HelpCircle, Terminal, Clock } from 'lucide-react';

export function CustomNode({ data, selected }: any) {
  const type = data.type || 'api';
  const label = data.label || 'Node';
  const execState = data.execState; // 'running', 'completed', 'failed', 'skipped' or undefined

  const getIcon = () => {
    switch (type) {
      case 'api': return <Send size={16} />;
      case 'db_sp': return <Database size={16} />;
      case 'condition': return <GitBranch size={16} />;
      case 'loop': return <RefreshCw size={16} />;
      case 'auth': return <Key size={16} />;
      case 'script': return <Terminal size={16} />;
      case 'wait': return <Clock size={16} />;
      default: return <HelpCircle size={16} />;
    }
  };

  const getClassName = () => {
    let base = `react-flow-node-custom node-${type}`;
    if (execState) {
      base += ` node-exec-${execState}`;
    }
    return base;
  };

  const getDetails = () => {
    switch (type) {
      case 'api':
        return `${data.config?.method || 'GET'} ${data.config?.url || 'Configure API...'}`;
      case 'db_sp':
        return `${data.config?.dbType || 'SQL'} | ${data.config?.isStoredProcedure ? 'SP:' : 'SQL:'} ${data.config?.query || 'Configure DB...'}`;
      case 'condition':
        return `IF: ${data.config?.expression || 'Configure Condition...'}`;
      case 'loop':
        return `LOOP: ${data.config?.arrayExpression || 'Configure Loop...'}`;
      case 'auth':
        return `Auth Token Generator`;
      case 'script':
        return `${data.config?.language === 'csharp' ? 'C#' : 'JS'} Script Block`;
      case 'wait':
        return `WAIT: ${data.config?.expression || '10'}s`;
      default:
        return 'Configure...';
    }
  };

  return (
    <div className={getClassName()} style={{ width: '100%', height: '100%', minWidth: 170, minHeight: 80, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {/* NodeResizer shows when selected */}
      <NodeResizer 
        minWidth={170} 
        minHeight={80} 
        isVisible={selected}
        lineStyle={{ border: '1.5px solid var(--accent-light)' }}
        handleStyle={{ width: 8, height: 8, background: 'var(--accent)', border: '1px solid white', borderRadius: '50%' }}
      />

      {/* Inputs are always Top */}
      <Handle type="target" position={Position.Top} id="input" />

      <div className="node-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '2px', borderBottom: 'none', paddingBottom: 0, marginBottom: '6px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {getIcon()}
          <span>{label}</span>
        </div>
        <div style={{ fontSize: '0.62rem', color: 'var(--accent-light)', fontFamily: 'var(--font-mono)', fontWeight: 500, letterSpacing: '0.02em', opacity: 0.85 }}>
          ref: nodes.{(data.alias || data.id || 'step').trim().replace(/[^a-zA-Z0-9_$]/g, '_')}
        </div>
      </div>

      <div className="node-body">
        <span style={{ 
          display: 'block', 
          overflow: 'hidden', 
          textOverflow: 'ellipsis', 
          whiteSpace: 'nowrap',
          maxWidth: '145px'
        }}>
          {getDetails()}
        </span>
        {execState && (
          <span style={{ 
            fontSize: '0.65rem', 
            fontWeight: 'bold', 
            textTransform: 'uppercase',
            color: execState === 'completed' ? 'var(--success)' : execState === 'failed' ? 'var(--danger)' : 'var(--accent-light)'
          }}>
            Status: {execState}
          </span>
        )}
      </div>

      {/* Outputs are always Bottom */}
      {type === 'condition' ? (
        <>
          <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: '20%', fontSize: '0.65rem', color: 'var(--success)', fontWeight: 'bold', whiteSpace: 'nowrap' }}>T</div>
          <Handle 
            type="source" 
            position={Position.Bottom} 
            id="true" 
            style={{ left: '30%', backgroundColor: 'var(--success)' }} 
          />
          <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: '70%', fontSize: '0.65rem', color: 'var(--danger)', fontWeight: 'bold', whiteSpace: 'nowrap' }}>F</div>
          <Handle 
            type="source" 
            position={Position.Bottom} 
            id="false" 
            style={{ left: '70%', backgroundColor: 'var(--danger)' }} 
          />
        </>
      ) : type === 'loop' ? (
        <>
          <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: '15%', fontSize: '0.65rem', color: '#f472b6', fontWeight: 'bold', whiteSpace: 'nowrap' }}>Loop</div>
          <Handle 
            type="source" 
            position={Position.Bottom} 
            id="loopBody" 
            style={{ left: '30%', backgroundColor: '#f472b6' }} 
          />
          <div style={{ position: 'absolute', top: 'calc(100% + 4px)', left: '60%', fontSize: '0.65rem', color: 'var(--accent-light)', fontWeight: 'bold', whiteSpace: 'nowrap' }}>Done</div>
          <Handle 
            type="source" 
            position={Position.Bottom} 
            id="onComplete" 
            style={{ left: '70%', backgroundColor: 'var(--accent-light)' }} 
          />
        </>
      ) : (
        <Handle type="source" position={Position.Bottom} id="output" />
      )}
    </div>
  );
}
