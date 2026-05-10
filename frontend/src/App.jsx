import { useState, useEffect, useRef } from 'react';
import { CheckCircle, Clock, FileText, FolderOpen, LoaderCircle, Play, Search, ShieldCheck, UploadCloud } from 'lucide-react';

const pipelineSteps = [
  {
    id: 'extracting',
    label: 'Extraction',
    detail: 'Reading invoices and bank statements',
    icon: Search,
  },
  {
    id: 'syncing',
    label: 'Odoo Sync',
    detail: 'Creating bills and statement entries',
    icon: UploadCloud,
  },
  {
    id: 'matching',
    label: 'AI Matching',
    detail: 'Comparing bills against payment lines',
    icon: ShieldCheck,
  },
  {
    id: 'reporting',
    label: 'Report',
    detail: 'Preparing reconciliation results',
    icon: FileText,
  },
];

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const supportedExtensions = ['.pdf', '.png', '.jpg', '.jpeg', '.csv'];

const getFileEndpoint = (fileName) => {
  const lowerName = fileName.toLowerCase();
  if (lowerName.endsWith('.csv')) return '/api/upload/statement';
  if (['.pdf', '.png', '.jpg', '.jpeg'].some(ext => lowerName.endsWith(ext))) return '/api/upload/invoice';
  return null;
};

const extractAmount = (reason = '') => {
  const amountMatch = reason.match(/amount \(([^)]+)\)/i);
  return amountMatch ? amountMatch[1] : null;
};

const formatConfidence = (confidence) => {
  if (typeof confidence !== 'number') return 'Not stated';
  return `${Math.round(confidence * 100)}%`;
};

function App() {
  const [logs, setLogs] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isReportLoading, setIsReportLoading] = useState(false);
  const [pipelinePhase, setPipelinePhase] = useState('idle');
  const [report, setReport] = useState(null);
  const logEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const startPipeline = async () => {
    setIsRunning(true);
    setReport(null);
    setPipelinePhase('extracting');
    setLogs(prev => [...prev, "System: Triggering Reconciliation Pipeline..."]);
    try {
      const response = await fetch(`${API_BASE_URL}/api/run`, { method: 'POST' });
      if (!response.ok) {
        throw new Error('Pipeline request was rejected.');
      }
      setLogs(prev => [...prev, "System: Pipeline accepted. Watching live progress..."]);
    } catch (e) {
      setLogs(prev => [...prev, `System Error: ${e.message}`]);
      setIsRunning(false);
      setPipelinePhase('error');
    }
  };

  const handleFolderUpload = async (event) => {
    const selectedFiles = Array.from(event.target.files || []);
    const supportedFiles = selectedFiles.filter(file => getFileEndpoint(file.name));

    if (!supportedFiles.length) {
      setLogs(prev => [...prev, "System WARNING: No supported documents found in the selected folder."]);
      event.target.value = null;
      return;
    }

    setIsUploading(true);
    setReport(null);
    setLogs(prev => [
      ...prev,
      `System: Folder selected. Uploading ${supportedFiles.length} reconciliation document${supportedFiles.length === 1 ? '' : 's'}...`
    ]);

    let uploadedCount = 0;

    try {
      for (const file of supportedFiles) {
        const endpoint = getFileEndpoint(file.name);
        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
          method: 'POST',
          body: formData,
        });

        if (!response.ok) {
          throw new Error(`Failed to upload ${file.name}.`);
        }

        uploadedCount += 1;
        setLogs(prev => [...prev, `System: ${file.name} uploaded successfully.`]);
      }

      setLogs(prev => [...prev, `System: Folder intake complete. ${uploadedCount} document${uploadedCount === 1 ? '' : 's'} ready for reconciliation.`]);
    } catch (e) {
      setLogs(prev => [...prev, `System ERROR: ${e.message}`]);
    } finally {
      setIsUploading(false);
      event.target.value = null;
    }
  };

  const triggerFolderSelect = () => {
    fileInputRef.current.click();
  };

  const handleApprove = () => {
    setLogs(prev => [...prev, "System: Match Approved! In a full implementation, this would trigger Odoo reconciliation."]);
  };

  const handleReject = () => {
    setLogs(prev => [...prev, "System: Match Rejected. Flagged for manual review."]);
  };

  const loadReport = async () => {
    setIsReportLoading(true);
    setPipelinePhase('reporting');
    setLogs(prev => [...prev, "System: Loading reconciliation report..."]);
    try {
      const response = await fetch(`${API_BASE_URL}/api/report`);
      if (response.ok) {
        const data = await response.json();
        setReport(data);
        setPipelinePhase('complete');
        setLogs(prev => [...prev, "System: Report loaded."]);
      } else {
        const details = await response.json().catch(() => null);
        setPipelinePhase(report ? 'complete' : 'idle');
        setLogs(prev => [...prev, `System ERROR: ${details?.error || 'Failed to load report.'}`]);
      }
    } catch (e) {
      setPipelinePhase(report ? 'complete' : 'error');
      setLogs(prev => [...prev, `System ERROR: ${e.message}`]);
    } finally {
      setIsReportLoading(false);
    }
  };

  const updatePipelineFromLog = (message) => {
    const log = message.toLowerCase();
    if (log.includes('error') || log.includes('crashed') || log.includes('failed')) {
      setIsRunning(false);
      setPipelinePhase('error');
      return;
    }
    if (log.includes('report written') || log.includes('reconciliation report written')) {
      setIsRunning(false);
      setPipelinePhase('complete');
      return;
    }
    if (log.includes('ai matching') || log.includes('match found') || log.includes('reconcile')) {
      setPipelinePhase('matching');
      return;
    }
    if (log.includes('odoo sync') || log.includes('vendor bill') || log.includes('bank statement')) {
      setPipelinePhase('syncing');
      return;
    }
    if (log.includes('extraction') || log.includes('extracting') || log.includes('processing')) {
      setPipelinePhase('extracting');
    }
  };

  const activeStepIndex = pipelineSteps.findIndex(step => step.id === pipelinePhase);
  const getStepState = (index) => {
    if (pipelinePhase === 'complete') return 'complete';
    if (pipelinePhase === 'error') return index <= Math.max(activeStepIndex, 0) ? 'error' : 'waiting';
    if (activeStepIndex === -1) return 'waiting';
    if (index < activeStepIndex) return 'complete';
    if (index === activeStepIndex) return 'active';
    return 'waiting';
  };

  const reportMatches = Array.isArray(report) ? report : [];
  const totalMatches = reportMatches.length;
  const highConfidenceMatches = reportMatches.filter(match => (match.confidence || 0) >= 0.8).length;
  const reviewMatches = totalMatches - highConfidenceMatches;

  useEffect(() => {
    const eventSource = new EventSource(`${API_BASE_URL}/api/logs`);
    eventSource.onmessage = (event) => {
      setLogs(prev => [...prev, event.data]);
      updatePipelineFromLog(event.data);
    };
    return () => eventSource.close();
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  return (
    <div className="min-h-screen p-8 md:p-12 lg:p-20 flex flex-col gap-12 max-w-7xl mx-auto">
      
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-center gap-6">
        <div>
          <h1 className="font-display font-extrabold text-5xl md:text-6xl tracking-tight text-primary">
            Primer<span className="text-accent">AI</span>
          </h1>
          <p className="text-muted mt-2 font-medium text-lg">Autonomous Reconciliation Agent Console</p>
        </div>
        
        <div className="flex gap-4">
          <div className="neu-well py-3 px-6 rounded-full flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-success animate-pulse shadow-[0_0_10px_#38B2AC]"></div>
            <span className="font-bold text-sm">Odoo Connected</span>
          </div>
          <div className="neu-well py-3 px-6 rounded-full flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-success animate-pulse shadow-[0_0_10px_#38B2AC]"></div>
            <span className="font-bold text-sm">Gemini Online</span>
          </div>
        </div>
      </header>

      {/* Pipeline Status */}
      <section className="neu-card flex flex-col gap-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <h2 className="font-display font-bold text-2xl">Pipeline Status</h2>
          <div className={`pipeline-overview ${isRunning || isReportLoading ? 'pipeline-overview-active' : ''}`}>
            <div className="flex items-center gap-3">
              {pipelinePhase === 'complete' ? (
                <CheckCircle className="w-5 h-5 text-success" />
              ) : pipelinePhase === 'error' ? (
                <Clock className="w-5 h-5 text-red-500" />
              ) : isRunning || isReportLoading ? (
                <LoaderCircle className="w-5 h-5 text-accent animate-spin" />
              ) : (
                <Clock className="w-5 h-5 text-muted" />
              )}
              <div>
                <p className="font-bold text-primary">
                  {pipelinePhase === 'idle' && 'Ready to run'}
                  {pipelinePhase === 'complete' && 'Report ready'}
                  {pipelinePhase === 'error' && 'Needs attention'}
                  {!['idle', 'complete', 'error'].includes(pipelinePhase) && pipelineSteps[activeStepIndex]?.label}
                </p>
                <p className="text-sm text-muted">
                  {pipelinePhase === 'idle' && 'Select a source folder, then run reconciliation.'}
                  {pipelinePhase === 'complete' && 'The latest reconciliation output is available below.'}
                  {pipelinePhase === 'error' && 'Check the log stream for the step that failed.'}
                  {!['idle', 'complete', 'error'].includes(pipelinePhase) && pipelineSteps[activeStepIndex]?.detail}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pipeline-horizontal">
          {pipelineSteps.map((step, index) => {
            const Icon = step.icon;
            const state = getStepState(index);
            return (
              <div key={step.id} className={`pipeline-step pipeline-step-${state}`}>
                <div className="pipeline-step-orb">
                  {state === 'complete' ? (
                    <CheckCircle className="w-5 h-5" />
                  ) : state === 'active' ? (
                    <LoaderCircle className="w-5 h-5 animate-spin" />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <span className="font-bold text-lg">{index + 1}. {step.label}</span>
                  <p className="text-sm mt-1">{step.detail}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
        <div className="lg:col-span-1 flex flex-col gap-12">
          <div className="neu-card flex flex-col gap-6">
            <h2 className="font-display font-bold text-2xl">Command Center</h2>

            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              onChange={handleFolderUpload}
              accept={supportedExtensions.join(',')}
              multiple
              webkitdirectory=""
              directory=""
            />

            <button
              onClick={triggerFolderSelect}
              disabled={isUploading || isRunning}
              className="neu-btn w-full"
            >
              {isUploading ? (
                <>
                  <LoaderCircle className="w-5 h-5 animate-spin" />
                  Importing Folder...
                </>
              ) : (
                <>
                  <FolderOpen className="w-5 h-5" />
                  Select Source Folder
                </>
              )}
            </button>

            <button
              onClick={startPipeline}
              disabled={isRunning || isUploading}
              className="neu-btn neu-btn-primary w-full group"
            >
              <Play className="w-5 h-5 group-hover:scale-110 transition-transform" />
              {isRunning ? 'Pipeline Running...' : 'Run Reconciliation'}
            </button>

            <div className="neu-well py-5">
              <p className="font-bold">Folder intake</p>
              <p className="text-sm text-muted mt-1">PDF, PNG, JPG, JPEG, and CSV files in the selected folder are prepared for reconciliation.</p>
            </div>
          </div>

          <div className="neu-card flex flex-col gap-6">
            <div className="flex justify-between items-center gap-4">
              <h2 className="font-display font-bold text-2xl">Matches Pending Approval</h2>
              <span className="neu-well px-4 py-1 rounded-full text-sm font-bold text-accent">1 Match Found</span>
            </div>

            <div className="bg-background shadow-inset-small rounded-3xl p-6 flex flex-col gap-6">
              <div className="flex items-center gap-6">
                <div className="w-16 h-16 rounded-full bg-background shadow-inset-deep flex items-center justify-center">
                  <span className="font-display font-extrabold text-success text-xl">99%</span>
                </div>
                <div>
                  <h3 className="font-bold text-lg">TechCorp Solutions Inv-1001</h3>
                  <p className="text-muted text-sm mt-1">Matched with Vendor Bill ID: 1</p>
                </div>
              </div>
              <div className="flex gap-4">
                <button onClick={handleReject} className="neu-btn text-muted hover:text-red-500 flex-1">Reject</button>
                <button onClick={handleApprove} className="neu-btn neu-btn-primary flex-1">Approve</button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 flex flex-col gap-12">
          <div className="neu-well h-96 overflow-hidden flex flex-col relative">
            <div className="absolute top-0 left-0 right-0 h-8 bg-gradient-to-b from-[#E0E5EC] to-transparent z-10"></div>
            <div className="flex-1 overflow-y-auto font-mono text-sm leading-relaxed p-4 space-y-2 pb-12">
              {logs.map((log, i) => (
                <div key={i} className={`
                  ${log.includes('ERROR') ? 'text-red-500 font-bold' : ''}
                  ${log.includes('INFO') ? 'text-primary' : ''}
                  ${log.includes('WARNING') ? 'text-yellow-600' : ''}
                  ${!log.includes('INFO') && !log.includes('ERROR') && !log.includes('WARNING') ? 'text-muted' : ''}
                `}>
                  {log}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
            <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-[#E0E5EC] to-transparent z-10 pointer-events-none"></div>
          </div>

          <div className="neu-card flex flex-col gap-6">
            <h2 className="font-display font-bold text-2xl">Reconciliation Report</h2>
            <button
              onClick={loadReport}
              disabled={isReportLoading}
              className="neu-btn neu-btn-primary w-full"
            >
              {isReportLoading ? (
                <>
                  <LoaderCircle className="w-5 h-5 animate-spin" />
                  Loading Report...
                </>
              ) : (
                <>
                  <FileText className="w-5 h-5" />
                  Load Report
                </>
              )}
            </button>
            {report && (
              <div className="report-narrative">
                <div className="report-summary-grid">
                  <div>
                    <span>Total matched items</span>
                    <strong>{totalMatches}</strong>
                  </div>
                  <div>
                    <span>Auto-clear candidates</span>
                    <strong>{highConfidenceMatches}</strong>
                  </div>
                  <div>
                    <span>Manual review items</span>
                    <strong>{reviewMatches}</strong>
                  </div>
                </div>

                {reportMatches.map((match, index) => {
                  const amount = extractAmount(match.reason);
                  const confidence = formatConfidence(match.confidence);
                  const isAutoClear = (match.confidence || 0) >= 0.8;

                  return (
                    <article key={`${match.bill_id}-${match.statement_line_ref}-${index}`} className="report-entry">
                      <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
                        <div>
                          <p className="text-sm font-bold text-accent">Reconciliation item {index + 1}</p>
                          <h3 className="font-display font-bold text-xl mt-1">{match.statement_line_ref || 'Unreferenced statement line'}</h3>
                        </div>
                        <span className={`report-badge ${isAutoClear ? 'report-badge-clear' : 'report-badge-review'}`}>
                          {isAutoClear ? 'Ready to clear' : 'Review required'}
                        </span>
                      </div>

                      <dl className="report-ledger">
                        <div>
                          <dt>Matched vendor bill</dt>
                          <dd>Vendor Bill ID {match.bill_id || 'not provided'}</dd>
                        </div>
                        <div>
                          <dt>Match confidence</dt>
                          <dd>{confidence}</dd>
                        </div>
                        <div>
                          <dt>Payment amount</dt>
                          <dd>{amount ? `$${amount}` : 'Amount not stated'}</dd>
                        </div>
                      </dl>

                      <p className="text-primary leading-relaxed">
                        The system identified this bank statement line as a likely settlement of the vendor bill noted above. The matching basis includes the available reference, vendor name, payment amount, and date evidence captured during reconciliation.
                      </p>
                      {match.reason && (
                        <p className="text-sm text-muted leading-relaxed">
                          Accounting note: {match.reason}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
