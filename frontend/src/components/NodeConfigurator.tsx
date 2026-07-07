import React from 'react';
import { X, Trash2 } from 'lucide-react';

interface NodeConfiguratorProps {
  node: any;
  onChange: (nodeId: string, updatedConfig: any, label: string, alias?: string) => void;
  onClose: () => void;
  onDelete?: (nodeId: string) => void;
  allNodes?: any[];
  isLocked?: boolean;
}

export function NodeConfigurator({ node, onChange, onClose, onDelete, allNodes, isLocked = false }: NodeConfiguratorProps) {
  if (!node) return null;

  const type = node.data.type || 'api';
  const label = node.data.label !== undefined && node.data.label !== null ? node.data.label : 'Node';
  const alias = node.data.alias !== undefined && node.data.alias !== null ? node.data.alias : node.id;
  const config = node.data.config || {};

  const handleConfigChange = (key: string, value: any) => {
    onChange(node.id, { ...config, [key]: value }, label, alias);
  };

  // Serialize objects/arrays to a formatted JSON string for textarea display.
  // Plain strings are returned as-is so the user can type freely.
  const toJsonString = (value: any): string => {
    if (value === null || value === undefined) return '';
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  };

  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(node.id, config, e.target.value, alias);
  };

  const handleAliasChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value;
    const sanitized = rawVal.replace(/[^a-zA-Z0-9_$]/g, '_');
    onChange(node.id, config, label, sanitized);
  };

  return (
    <div className="details-drawer glass" style={{ width: '100%', height: '100%' }}>
      <div className="drawer-header">
        <div>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 700 }}>Configure Node</h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
            ID: {node.id} | TYPE: {type}
          </span>
        </div>
        <button 
          onClick={onClose} 
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
        >
          <X size={20} />
        </button>
      </div>

      <div className="drawer-body" style={{ position: 'relative' }}>
        {isLocked && (
          <div style={{ fontSize: '0.72rem', color: 'var(--warning)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px', background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', padding: '6px 12px', borderRadius: '6px', marginBottom: '8px' }}>
            🔒 Canvas is locked. Configuration is read-only.
          </div>
        )}
        <fieldset disabled={isLocked} style={{ border: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '14px', width: '100%' }}>
          {/* Common Fields: Name / Label & Alias */}
          {(() => {
            const currentAlias = (node.data.alias || node.id).trim();
            const isAliasDuplicate = allNodes?.some(n => n.id !== node.id && (n.data.alias || n.id).trim() === currentAlias);
            
            return (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '8px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Step Name</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={label} 
                      onChange={handleLabelChange} 
                      placeholder="E.g., Fetch Users" 
                    />
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Step Alias</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={alias} 
                      onChange={handleAliasChange} 
                      placeholder="E.g., get_weather" 
                      style={{ fontFamily: 'var(--font-mono)' }}
                    />
                  </div>
                </div>

                <div style={{ marginBottom: '16px' }}>
                  {isAliasDuplicate && (
                    <span style={{ color: 'var(--danger)', fontSize: '0.7rem', display: 'block', fontWeight: 600, marginBottom: '4px' }}>
                      ⚠️ Alias is already in use by another step.
                    </span>
                  )}
                  <span style={{ fontSize: '0.7rem', color: 'var(--accent-light)', fontFamily: 'var(--font-mono)', display: 'block' }}>
                    Reference Path: {"{{nodes." + alias + ".result}}"}
                  </span>
                </div>
              </>
            );
          })()}

        {/* API & Auth Configs */}
        {(type === 'api' || type === 'auth') && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Request URL</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={config.url || ''} 
                  onChange={(e) => handleConfigChange('url', e.target.value)} 
                  placeholder="https://api.example.com/users or {{nodes.Auth.output.data.url}}" 
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Method</label>
                <select 
                  className="form-select" 
                  value={config.method || 'GET'} 
                  onChange={(e) => handleConfigChange('method', e.target.value)}
                >
                  <option value="GET">GET</option>
                  <option value="POST">POST</option>
                  <option value="PUT">PUT</option>
                  <option value="DELETE">DELETE</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              {type === 'api' && allNodes && allNodes.length > 0 ? (
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Inherit Bearer Token</label>
                  <select 
                    className="form-select"
                    value={config.authSourceNodeId || ''}
                    onChange={(e) => handleConfigChange('authSourceNodeId', e.target.value)}
                  >
                    <option value="">None (Custom Input)</option>
                    {allNodes
                      .filter((n: any) => n.id !== node.id && (n.data?.type === 'auth' || n.data?.type === 'api'))
                      .map((n: any) => (
                        <option key={n.id} value={n.id}>
                          {n.data?.label || n.id}
                        </option>
                      ))
                    }
                  </select>
                </div>
              ) : <div />}

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Authentication Type</label>
                <select 
                  className="form-select" 
                  value={config.authType || 'none'} 
                  onChange={(e) => handleConfigChange('authType', e.target.value)}
                >
                  <option value="none">No Auth</option>
                  <option value="bearer">Bearer Token</option>
                  <option value="basic">Basic Auth</option>
                </select>
              </div>
            </div>

            {config.authType === 'bearer' && (
              <div className="form-group">
                <label className="form-label">Token</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={config.token || ''} 
                  onChange={(e) => handleConfigChange('token', e.target.value)} 
                  placeholder="token-value or {{nodes.Auth.output.data.token}}" 
                />
              </div>
            )}

            {config.authType === 'basic' && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Username</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    value={config.username || ''} 
                    onChange={(e) => handleConfigChange('username', e.target.value)} 
                    placeholder="Username" 
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label className="form-label">Password</label>
                  <input 
                    type="password" 
                    className="form-input" 
                    value={config.password || ''} 
                    onChange={(e) => handleConfigChange('password', e.target.value)} 
                    placeholder="Password" 
                  />
                </div>
              </div>
            )}

            <div className="form-group">
              <label className="form-label">Headers (JSON format)</label>
              <textarea 
                className="form-textarea" 
                rows={3}
                value={toJsonString(config.headers)} 
                onChange={(e) => handleConfigChange('headers', e.target.value)} 
                placeholder='{ "Content-Type": "application/json" }'
              />
            </div>

            <div className="form-group">
              <label className="form-label">Request Body (JSON format)</label>
              <textarea 
                className="form-textarea" 
                rows={5}
                value={toJsonString(config.body)} 
                onChange={(e) => handleConfigChange('body', e.target.value)} 
                placeholder='{ "name": "{{trigger.userName}}" }'
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">TLS Certificate Mode</label>
                <select
                  className="form-select"
                  value={config.tlsInsecure ? 'insecure' : 'verify'}
                  onChange={(e) => handleConfigChange('tlsInsecure', e.target.value === 'insecure')}
                >
                  <option value="verify">Verify Certificate (Recommended)</option>
                  <option value="insecure">Skip Verification (Debug Only)</option>
                </select>
              </div>

              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '24px' }}>
                For private/corporate cert chains, keep verify mode and add CA cert below.
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Custom CA Certificate (PEM, optional)</label>
              <textarea
                className="form-textarea"
                rows={6}
                value={config.caCert || ''}
                onChange={(e) => handleConfigChange('caCert', e.target.value)}
                placeholder={'-----BEGIN CERTIFICATE-----\nMIID...\n-----END CERTIFICATE-----'}
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                Add root/intermediate CA PEM text to fix certificate chain errors like unable to verify the first certificate.
              </span>
            </div>
          </>
        )}

        {/* Database & Stored Procedure Config */}
        {type === 'db_sp' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Database Type</label>
                <select 
                  className="form-select" 
                  value={config.dbType || 'sqlite'} 
                  onChange={(e) => handleConfigChange('dbType', e.target.value)}
                >
                  <option value="sqlite">SQLite (Embedded)</option>
                  <option value="postgres">PostgreSQL</option>
                  <option value="mysql">MySQL / MariaDB</option>
                  <option value="mssql">Microsoft SQL Server</option>
                </select>
              </div>

              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '8px', marginBottom: 0, marginTop: '24px' }}>
                <input 
                  type="checkbox" 
                  id="isStoredProcedure"
                  checked={config.isStoredProcedure || false} 
                  onChange={(e) => handleConfigChange('isStoredProcedure', e.target.checked)} 
                />
                <label htmlFor="isStoredProcedure" className="form-label" style={{ marginBottom: 0 }}>Is Stored Procedure</label>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Connection String</label>
              <input 
                type="text" 
                className="form-input" 
                value={config.connectionString || ''} 
                onChange={(e) => handleConfigChange('connectionString', e.target.value)} 
                placeholder={config.dbType === 'sqlite' ? './data/external.db' : 'postgresql://user:pass@localhost:5432/dbname'} 
              />
            </div>

            {config.dbType !== 'sqlite' && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Authentication Type</label>
                    <select 
                      className="form-select" 
                      value={config.authType || 'none'} 
                      onChange={(e) => handleConfigChange('authType', e.target.value)}
                    >
                      <option value="none">Standard Connection String</option>
                      <option value="sso">SSO / Auth Token</option>
                    </select>
                  </div>

                  {config.authType === 'sso' && allNodes && allNodes.length > 0 ? (
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label">Inherit SSO Token From</label>
                      <select 
                        className="form-select"
                        value={config.authSourceNodeId || ''}
                        onChange={(e) => handleConfigChange('authSourceNodeId', e.target.value)}
                      >
                        <option value="">None (Custom Input)</option>
                        {allNodes
                          .filter((n: any) => n.id !== node.id && (n.data?.type === 'auth' || n.data?.type === 'api'))
                          .map((n: any) => (
                            <option key={n.id} value={n.id}>
                              {n.data?.label || n.id}
                            </option>
                          ))
                        }
                      </select>
                    </div>
                  ) : <div />}
                </div>

                {config.authType === 'sso' && !config.authSourceNodeId && (
                  <div className="form-group">
                    <label className="form-label">SSO Token (Manual or Expression)</label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={config.token || ''} 
                      onChange={(e) => handleConfigChange('token', e.target.value)} 
                      placeholder="e.g. {{nodes.SSO_Step.output.data.token}}" 
                    />
                  </div>
                )}
              </>
            )}

            <div className="form-group">
              <label className="form-label">
                {config.isStoredProcedure ? 'Stored Procedure Name' : 'SQL Query Statement'}
              </label>
              <textarea 
                className="form-textarea" 
                rows={5}
                value={config.query || ''} 
                onChange={(e) => handleConfigChange('query', e.target.value)} 
                placeholder={config.isStoredProcedure ? 'sp_create_invoice' : 'INSERT INTO invoices (user_id, total) VALUES ($1, $2)'}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Parameters (JSON Array or Object)</label>
              <textarea 
                className="form-textarea" 
                rows={4}
                value={config.params || ''} 
                onChange={(e) => handleConfigChange('params', e.target.value)} 
                placeholder={config.isStoredProcedure ? '{ "invoiceAmount": 500 }' : '[ "{{trigger.userId}}", 1500 ]'}
              />
            </div>
          </>
        )}

        {/* Condition Config */}
        {type === 'condition' && (
          <div className="form-group">
            <label className="form-label">Condition JS Expression</label>
            <textarea 
              className="form-textarea" 
              rows={6}
              value={config.expression || ''} 
              onChange={(e) => handleConfigChange('expression', e.target.value)} 
              placeholder='nodes.ApiNodeId.output.status === 200 && trigger.amount > 1000'
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
              Write a valid JavaScript boolean expression. You can access previous node outputs via: <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '2px 4px', borderRadius: '4px' }}>nodes.NodeID.output</code> or initial trigger payload via <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '2px 4px', borderRadius: '4px' }}>trigger</code>.
            </span>
          </div>
        )}

        {/* Script Config */}
        {type === 'script' && (
          <>
            <div className="form-group">
              <label className="form-label">Script Language</label>
              <select 
                className="form-input" 
                value={config.language || 'javascript'} 
                onChange={(e) => handleConfigChange('language', e.target.value)}
              >
                <option value="javascript">JavaScript (NodeJS Local)</option>
                <option value="csharp">C# (.NET Core CLI)</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">
                {config.language === 'csharp' ? 'C# Code Body (Main Method)' : 'JavaScript Code Body'}
              </label>
              <textarea 
                className="form-textarea" 
                rows={12}
                style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', lineHeight: '1.4' }}
                value={config.code || ''} 
                onChange={(e) => handleConfigChange('code', e.target.value)} 
                placeholder={
                  config.language === 'csharp' 
                    ? `// Write your custom C# statements here.\n// Print standard output (stdout) as result payload.\n\nstring message = "Hello from C# lead processing!";\nConsole.WriteLine($$"""{"message": "{message}", "status": "processed"}""");`
                    : `// Write your custom JavaScript code below.\n// Access previous node outputs: nodes.NodeID.output\n// Access loop item/index: item, index\n// Always use 'return' to output your results.\n\nconst leads = nodes.fetch_leads.output.data;\nreturn leads.filter(l => l.email.endsWith('.org'));`
                }
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: '1.4', display: 'block', marginTop: '6px' }}>
                {config.language === 'csharp' ? (
                  <span>
                    Statements will execute inside the <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '1px 3px', borderRadius: '4px' }}>Main</code> method of a temporary Program.cs. Output is collected from <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-light)' }}>stdout</code>. Requires the .NET SDK installed on the host machine.
                  </span>
                ) : (
                  <span>
                    JavaScript runs in a fast wrapper. Directly exposes <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '1px 3px', borderRadius: '4px' }}>nodes</code>, <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '1px 3px', borderRadius: '4px' }}>trigger</code>, <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '1px 3px', borderRadius: '4px' }}>item</code>, and <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '1px 3px', borderRadius: '4px' }}>index</code>. Must use <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--accent-light)' }}>return</code> to exit.
                  </span>
                )}
              </span>
            </div>
          </>
        )}

        {/* Loop Config */}
        {type === 'loop' && (
          <div className="form-group">
            <label className="form-label">Array Expression (JS)</label>
            <textarea 
              className="form-textarea" 
              rows={4}
              value={config.arrayExpression || ''} 
              onChange={(e) => handleConfigChange('arrayExpression', e.target.value)} 
              placeholder="nodes.FetchUsers.output.data"
            />
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', lineHeight: '1.4' }}>
              Provide the Javascript expression resolving to the array you want to loop over. Inside the loop body nodes, you can access the current element using: <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '2px 4px', borderRadius: '4px' }}>{"{{item}}"}</code> or index via <code style={{ fontFamily: 'var(--font-mono)', background: 'rgba(0,0,0,0.3)', padding: '2px 4px', borderRadius: '4px' }}>{"{{index}}"}</code>.
            </span>
          </div>
        )}

        {/* Wait Config */}
        {type === 'wait' && (
          <>
            <div className="form-group">
              <label className="form-label">Wait Time (Seconds or {"{{Template}}"} expression)</label>
              <input 
                type="text" 
                className="form-input" 
                value={config.expression || ''} 
                onChange={(e) => handleConfigChange('expression', e.target.value)} 
                placeholder="E.g., 10 or {{nodes.GetDelay.output.rows[0].delaySeconds}}" 
              />
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                Number of seconds to delay. Can be static or reference previous outputs via double curly braces.
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '16px' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Min Wait Bound (s)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={config.minWaitSeconds ?? 1} 
                  onChange={(e) => handleConfigChange('minWaitSeconds', parseInt(e.target.value) || 0)} 
                  placeholder="1" 
                />
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label">Max Wait Bound (s)</label>
                <input 
                  type="number" 
                  className="form-input" 
                  value={config.maxWaitSeconds ?? 300} 
                  onChange={(e) => handleConfigChange('maxWaitSeconds', parseInt(e.target.value) || 0)} 
                  placeholder="300" 
                />
              </div>
            </div>
          </>
        )}

        {/* Common Field: Error Handling Configuration */}
        <div className="form-group" style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', marginTop: '24px' }}>
          <label className="form-label" style={{ color: 'var(--warning)', fontWeight: 'bold' }}>On Step Error Behavior</label>
          <select 
            className="form-select" 
            value={config.onError || 'stop'} 
            onChange={(e) => handleConfigChange('onError', e.target.value)}
          >
            <option value="stop">Stop Workflow & Fail Run</option>
            <option value="continue_step">Continue Next Steps (Ignore Error)</option>
            <option value="continue_loop">Skip Iteration & Continue Loop</option>
          </select>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: '1.4', display: 'block', marginTop: '4px' }}>
            Choose what to do if this step experiences an execution failure. "Skip Iteration & Continue Loop" is only applicable if the step runs inside a loop body.
          </span>
        </div>

        </fieldset>

        {onDelete && !isLocked && (
          <div style={{ marginTop: '24px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
            <button 
              type="button" 
              className="btn btn-danger" 
              style={{ width: '100%', display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center' }}
              onClick={() => onDelete(node.id)}
            >
              <Trash2 size={16} />
              <span>Delete Step</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
