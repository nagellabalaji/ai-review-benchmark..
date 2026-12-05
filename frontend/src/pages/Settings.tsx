import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Cpu,
  Key,
  Shield,
  Save,
  CheckCircle,
  RefreshCw,
  Server,
  Globe,
  Radio,
  ExternalLink,
} from 'lucide-react';
import { ReviewerConfig } from '../types';
import {
  api,
  getApiBase,
  getStoredBackendUrl,
  isRemoteBackendConfigured,
  normalizeBackendUrl,
  setStoredBackendUrl,
} from '../services/api';

interface SettingsProps {
  reviewers: ReviewerConfig[];
  onSaveReviewer: (config: ReviewerConfig) => Promise<void>;
  onBackendChanged?: () => void;
}

export const Settings: React.FC<SettingsProps> = ({
  reviewers,
  onSaveReviewer,
  onBackendChanged,
}) => {
  const [healthData, setHealthData] = useState<any>(null);
  const [editingConfig, setEditingConfig] = useState<ReviewerConfig | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Backend connection state
  const [backendUrlInput, setBackendUrlInput] = useState(getStoredBackendUrl());
  const [isTestingBackend, setIsTestingBackend] = useState(false);
  const [backendTestStatus, setBackendTestStatus] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    checkHealth();
    if (reviewers.length > 0 && !editingConfig) {
      setEditingConfig({ ...reviewers[0] });
    }
  }, [reviewers]);

  const checkHealth = async () => {
    try {
      const data = await api.getHealth();
      setHealthData(data);
    } catch (err: any) {
      setHealthData({
        status: 'error',
        error: err.message,
      });
    }
  };

  const handleTestAndSaveBackend = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTestingBackend(true);
    setBackendTestStatus(null);

    const normalized = normalizeBackendUrl(backendUrlInput);
    try {
      if (normalized) {
        const testBase = normalized === '/api' ? '/api' : `${normalized}/api`;
        const testEndpoint = `${testBase}/health`;
        const res = await fetch(testEndpoint, { mode: 'cors' });
        if (res.ok) {
          const health = await res.json();
          setStoredBackendUrl(normalized);
          setBackendUrlInput(normalized);
          setBackendTestStatus({
            success: true,
            message: `Connected successfully to FastAPI backend v${health.version || '1.0.0'} at ${normalized}!`,
          });
          await checkHealth();
          onBackendChanged?.();
        } else {
          throw new Error(`Server returned HTTP ${res.status} (${res.statusText})`);
        }
      } else {
        setStoredBackendUrl('');
        setBackendTestStatus({
          success: true,
          message: 'Reset to standalone public mode (GitHub Pages preview).',
        });
        await checkHealth();
        onBackendChanged?.();
      }
    } catch (err: any) {
      setBackendTestStatus({
        success: false,
        message: `Connection failed: ${err.message}. Ensure the FastAPI server is running publicly over HTTPS (for GitHub Pages) and CORS allows ${window.location.origin}.`,
      });
    } finally {
      setIsTestingBackend(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingConfig) return;
    setIsSaving(true);
    try {
      await onSaveReviewer(editingConfig);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 font-sans max-w-7xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-white tracking-tight font-mono uppercase">
          Settings & AI Model Configurations
        </h1>
        <p className="text-xs text-gray-400 mt-1">
          Configure API credentials, custom backend server endpoints, and fine-tune reviewer system prompts.
        </p>
      </div>

      {/* Backend Connection Card */}
      <div className="glass-card rounded-xl p-5 border border-gray-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-800/80 pb-3">
          <div className="flex items-center space-x-2">
            <Server className="w-4 h-4 text-indigo-400" />
            <h3 className="text-xs font-mono uppercase tracking-wider text-white font-bold">
              FastAPI Backend Connection
            </h3>
          </div>
          <div className="flex items-center space-x-2 text-[11px] font-mono">
            <span className="text-gray-400">Current Mode:</span>
            {getStoredBackendUrl() ? (
              <span className="px-2 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800/60 font-semibold flex items-center space-x-1">
                <Radio className="w-3 h-3 animate-pulse" />
                <span>Connected Remote Backend</span>
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-indigo-950/80 text-indigo-300 border border-indigo-800/60 font-semibold flex items-center space-x-1">
                <Globe className="w-3 h-3" />
                <span>Standalone Public Preview (GitHub Pages)</span>
              </span>
            )}
          </div>
        </div>

        <form onSubmit={handleTestAndSaveBackend} className="space-y-3">
          <p className="text-xs text-gray-400">
            For high-volume public GitHub API fetching (5,000 req/hr) and dynamic Python AST verification, connect a running FastAPI backend (e.g. locally via <code className="text-indigo-300">uvicorn app.main:app</code> or hosted on Render/Railway/Fly.io):
          </p>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="e.g. http://localhost:8000 or https://my-backend.onrender.com (leave blank for static mode)"
              value={backendUrlInput}
              onChange={(e) => setBackendUrlInput(e.target.value)}
              className="flex-1 bg-[#121622] border border-gray-700 rounded-lg px-4 py-2.5 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500 placeholder-gray-500"
            />
            <button
              type="submit"
              disabled={isTestingBackend}
              className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-mono text-xs font-medium flex items-center justify-center space-x-2 shadow-lg shadow-indigo-600/20 shrink-0"
            >
              {isTestingBackend ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Testing Connection...</span>
                </>
              ) : (
                <>
                  <Server className="w-3.5 h-3.5" />
                  <span>Save & Connect</span>
                </>
              )}
            </button>
            {getStoredBackendUrl() && (
              <button
                type="button"
                onClick={() => {
                  setBackendUrlInput('');
                  setStoredBackendUrl('');
                  setBackendTestStatus({
                    success: true,
                    message: 'Reset to standalone public mode.',
                  });
                  checkHealth();
                  onBackendChanged?.();
                }}
                className="px-3 py-2.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300 font-mono text-xs border border-gray-700 shrink-0"
              >
                Reset
              </button>
            )}
          </div>

          {backendTestStatus && (
            <div
              className={`p-3 rounded-lg text-xs font-mono border ${
                backendTestStatus.success
                  ? 'bg-emerald-950/40 border-emerald-800/80 text-emerald-300'
                  : 'bg-rose-950/40 border-rose-800/80 text-rose-300'
              }`}
            >
              {backendTestStatus.message}
            </div>
          )}
        </form>
      </div>

      {/* Integration Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="glass-card rounded-xl p-5 border border-gray-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase text-gray-400">FastAPI Backend</span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                healthData?.status === 'error'
                  ? 'bg-rose-400'
                  : isRemoteBackendConfigured() || getApiBase()
                  ? 'bg-emerald-400 animate-pulse'
                  : 'bg-indigo-400'
              }`}
            />
          </div>
          <div className="text-sm font-bold font-mono text-white">
            {healthData?.status === 'error'
              ? 'BACKEND UNREACHABLE'
              : isRemoteBackendConfigured()
              ? 'REMOTE CONNECTED'
              : getApiBase()
              ? 'LOCAL PROXY ACTIVE'
              : 'STANDALONE PUBLIC MODE'}
          </div>
          <p className="text-[11px] font-mono text-gray-400 truncate">
            {healthData?.status === 'error'
              ? healthData.error
              : `API Base: ${getApiBase() || 'Browser Standalone'}`}
          </p>
        </div>

        <div className="glass-card rounded-xl p-5 border border-gray-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase text-gray-400">GitHub API Integration</span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                healthData?.github_configured ? 'bg-emerald-400' : 'bg-indigo-400'
              }`}
            />
          </div>
          <div className="text-sm font-bold font-mono text-white">
            {healthData?.github_configured ? 'PAT CONFIGURED (5,000 req/hr)' : 'PUBLIC REST API (60 req/hr)'}
          </div>
          <p className="text-[11px] font-mono text-gray-400">
            Supports arbitrary public GitHub repositories.
          </p>
        </div>

        <div className="glass-card rounded-xl p-5 border border-gray-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono uppercase text-gray-400">Review Analysis Engine</span>
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                healthData?.openai_configured ? 'bg-emerald-400' : 'bg-blue-400'
              }`}
            />
          </div>
          <div className="text-sm font-bold font-mono text-white">
            {healthData?.openai_configured ? 'LIVE OPENAI LLM READY' : 'STATIC PATTERN ENGINE'}
          </div>
          <p className="text-[11px] font-mono text-gray-400">
            {healthData?.openai_configured
              ? 'Live OpenAI reviews + Python AST verification.'
              : 'Deterministic client-side analysis when standalone.'}
          </p>
        </div>
      </div>

      {/* Reviewer Configuration Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Selector Sidebar */}
        <div className="space-y-2">
          <h3 className="text-xs font-mono uppercase tracking-wider text-gray-400 font-semibold mb-2">
            Reviewer Configurations
          </h3>
          {reviewers.map((rev) => (
            <div
              key={rev.id}
              onClick={() => setEditingConfig({ ...rev })}
              className={`p-3.5 rounded-xl cursor-pointer transition-all border ${
                editingConfig?.id === rev.id
                  ? 'bg-indigo-950/40 border-indigo-500 shadow-md shadow-indigo-500/10'
                  : 'glass-card glass-card-hover border-gray-800'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-bold font-mono text-white">{rev.name}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-gray-800 text-gray-400">
                  {rev.model_name}
                </span>
              </div>
              <p className="text-[11px] text-gray-400 line-clamp-2">
                {rev.description || rev.role_description}
              </p>
            </div>
          ))}
        </div>

        {/* Editor Form */}
        <div className="lg:col-span-2 glass-card rounded-xl p-5 border border-gray-800">
          {editingConfig ? (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-gray-800">
                <div>
                  <h3 className="text-sm font-bold text-white font-mono uppercase tracking-wider">
                    Edit {editingConfig.name}
                  </h3>
                  <p className="text-xs text-gray-400">Configure persona prompt and model hyperparameters.</p>
                </div>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-mono text-xs font-semibold flex items-center space-x-2 shadow-lg shadow-indigo-600/30 disabled:opacity-50"
                >
                  {isSaving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : savedSuccess ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-300" />
                      <span>Saved!</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Config</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-400 mb-1">Reviewer Name</label>
                  <input
                    type="text"
                    value={editingConfig.name}
                    onChange={(e) => setEditingConfig({ ...editingConfig, name: e.target.value })}
                    className="w-full bg-[#121622] border border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-400 mb-1">Model Name</label>
                  <input
                    type="text"
                    value={editingConfig.model_name}
                    onChange={(e) => setEditingConfig({ ...editingConfig, model_name: e.target.value })}
                    className="w-full bg-[#121622] border border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-400 mb-1">Description</label>
                <input
                  type="text"
                  value={editingConfig.description ?? editingConfig.role_description ?? ''}
                  onChange={(e) =>
                    setEditingConfig({
                      ...editingConfig,
                      description: e.target.value,
                      role_description: e.target.value,
                    })
                  }
                  className="w-full bg-[#121622] border border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-mono text-gray-400 mb-1">
                  System Persona Prompt
                </label>
                <textarea
                  rows={8}
                  value={editingConfig.system_prompt}
                  onChange={(e) => setEditingConfig({ ...editingConfig, system_prompt: e.target.value })}
                  className="w-full bg-[#121622] border border-gray-700 rounded-lg p-3 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500 leading-relaxed"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-mono text-gray-400 mb-1">
                    Temperature: {editingConfig.temperature}
                  </label>
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={editingConfig.temperature}
                    onChange={(e) =>
                      setEditingConfig({
                        ...editingConfig,
                        temperature: parseFloat(e.target.value),
                      })
                    }
                    className="w-full accent-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-mono text-gray-400 mb-1">Max Tokens</label>
                  <input
                    type="number"
                    value={editingConfig.max_tokens ?? 2048}
                    onChange={(e) =>
                      setEditingConfig({
                        ...editingConfig,
                        max_tokens: parseInt(e.target.value, 10) || 2048,
                      })
                    }
                    className="w-full bg-[#121622] border border-gray-700 rounded-lg px-3 py-2 text-xs font-mono text-gray-200 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </form>
          ) : (
            <div className="p-8 text-center text-gray-500 font-mono text-xs">
              Select a reviewer config to edit.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
