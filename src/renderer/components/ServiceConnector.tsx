import React, { useState, useEffect } from 'react';
import { ShareService, SERVICE_ICONS, SHARE_SERVICES, ShareServiceId } from '../../shared/shareTypes';

interface ServiceConnectorProps {
  onClose: () => void;
  onConnected: (serviceId: string) => void;
}

type ConnectionStatus = 'idle' | 'connecting' | 'success' | 'error';

interface ServiceState {
  status: ConnectionStatus;
  error?: string;
}

function ServiceConnector({ onClose, onConnected }: ServiceConnectorProps) {
  const [services, setServices] = useState<ShareService[]>([]);
  const [serviceStates, setServiceStates] = useState<Record<string, ServiceState>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    try {
      const connectedServices = await window.electronAPI.getConnectedServices();
      setServices(connectedServices);
    } catch (e) {
      console.error('Failed to load services:', e);
    } finally {
      setLoading(false);
    }
  };

  const handleConnect = async (serviceId: ShareServiceId) => {
    setServiceStates(prev => ({
      ...prev,
      [serviceId]: { status: 'connecting' },
    }));

    try {
      const result = await window.electronAPI.connectService(serviceId);

      if (result.success) {
        setServiceStates(prev => ({
          ...prev,
          [serviceId]: { status: 'success' },
        }));
        onConnected(serviceId);
        // Reload services to update connected status
        await loadServices();
      } else {
        setServiceStates(prev => ({
          ...prev,
          [serviceId]: { status: 'error', error: result.error },
        }));
      }
    } catch (e) {
      setServiceStates(prev => ({
        ...prev,
        [serviceId]: { status: 'error', error: String(e) },
      }));
    }
  };

  const handleDisconnect = async (serviceId: ShareServiceId) => {
    setServiceStates(prev => ({
      ...prev,
      [serviceId]: { status: 'connecting' },
    }));

    try {
      const result = await window.electronAPI.disconnectService(serviceId);

      if (result.success) {
        setServiceStates(prev => ({
          ...prev,
          [serviceId]: { status: 'idle' },
        }));
        // Reload services to update connected status
        await loadServices();
      } else {
        setServiceStates(prev => ({
          ...prev,
          [serviceId]: { status: 'error', error: result.error },
        }));
      }
    } catch (e) {
      setServiceStates(prev => ({
        ...prev,
        [serviceId]: { status: 'error', error: String(e) },
      }));
    }
  };

  const getServiceState = (serviceId: string): ServiceState => {
    return serviceStates[serviceId] || { status: 'idle' };
  };

  const connectedServices = services.filter(s => s.connected);
  const availableServices = services.filter(s => !s.connected);

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50">
      <div className="w-[480px] max-h-[80vh] bg-dark-900 border border-dark-700 rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-dark-800 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-dark-100">Connect Services</h2>
            <p className="text-sm text-dark-400 mt-0.5">
              Share screenshots directly to cloud storage and messaging apps
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-dark-800 text-dark-400 hover:text-dark-200 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <svg className="w-8 h-8 animate-spin text-primary-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Connected Services */}
              {connectedServices.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-dark-300 mb-3 flex items-center gap-2">
                    <svg className="w-4 h-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    Connected
                  </h3>
                  <div className="space-y-2">
                    {connectedServices.map(service => (
                      <ServiceCard
                        key={service.id}
                        service={service}
                        state={getServiceState(service.id)}
                        onConnect={() => handleConnect(service.id as ShareServiceId)}
                        onDisconnect={() => handleDisconnect(service.id as ShareServiceId)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Available Services */}
              {availableServices.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-dark-300 mb-3">
                    Available Services
                  </h3>
                  <div className="space-y-2">
                    {availableServices.map(service => (
                      <ServiceCard
                        key={service.id}
                        service={service}
                        state={getServiceState(service.id)}
                        onConnect={() => handleConnect(service.id as ShareServiceId)}
                        onDisconnect={() => handleDisconnect(service.id as ShareServiceId)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-dark-800 bg-dark-850">
          <p className="text-xs text-dark-500 text-center">
            OAuth tokens are stored securely in your system keychain.
            We never see or store your passwords.
          </p>
        </div>
      </div>
    </div>
  );
}

interface ServiceCardProps {
  service: ShareService;
  state: ServiceState;
  onConnect: () => void;
  onDisconnect: () => void;
}

function ServiceCard({ service, state, onConnect, onDisconnect }: ServiceCardProps) {
  const serviceConfig = SHARE_SERVICES[service.id as ShareServiceId];
  const iconPath = SERVICE_ICONS[service.icon] || SERVICE_ICONS.clipboard;
  const isLoading = state.status === 'connecting';

  return (
    <div className={`
      p-4 rounded-xl border transition-colors
      ${service.connected
        ? 'bg-dark-850 border-dark-700'
        : 'bg-dark-900 border-dark-800 hover:border-dark-700'
      }
    `}>
      <div className="flex items-center gap-4">
        {/* Icon */}
        <div className={`
          w-12 h-12 rounded-xl flex items-center justify-center
          ${service.connected ? 'bg-primary-500/20' : 'bg-dark-800'}
        `}>
          <svg
            className={`w-6 h-6 ${service.connected ? 'text-primary-400' : 'text-dark-400'}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={iconPath} />
          </svg>
        </div>

        {/* Info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h4 className="text-sm font-medium text-dark-100">{service.name}</h4>
            {service.connected && (
              <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 text-xs font-medium rounded-full">
                Connected
              </span>
            )}
          </div>
          {service.connected && service.lastUsed ? (
            <p className="text-xs text-dark-500 mt-0.5">
              Last used {formatDate(service.lastUsed)}
            </p>
          ) : (
            <p className="text-xs text-dark-500 mt-0.5">
              {serviceConfig?.supportsDirectUpload
                ? 'Upload screenshots directly'
                : 'Share via webhook'}
            </p>
          )}
        </div>

        {/* Action Button */}
        {service.connected ? (
          <button
            onClick={onDisconnect}
            disabled={isLoading}
            className={`
              px-4 py-2 rounded-lg text-sm font-medium transition-colors
              ${isLoading
                ? 'bg-dark-700 text-dark-500 cursor-not-allowed'
                : 'bg-dark-800 hover:bg-red-500/20 text-dark-300 hover:text-red-400'
              }
            `}
          >
            {isLoading ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              'Disconnect'
            )}
          </button>
        ) : (
          <button
            onClick={onConnect}
            disabled={isLoading}
            className={`
              px-4 py-2 rounded-lg text-sm font-medium transition-colors
              ${isLoading
                ? 'bg-primary-500/50 text-white/50 cursor-not-allowed'
                : 'bg-primary-500 hover:bg-primary-600 text-white'
              }
            `}
          >
            {isLoading ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            ) : (
              'Connect'
            )}
          </button>
        )}
      </div>

      {/* Error Message */}
      {state.status === 'error' && state.error && (
        <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
          <p className="text-xs text-red-400">{state.error}</p>
        </div>
      )}

      {/* Token Expiry Warning */}
      {service.connected && service.tokenExpiry && isTokenExpiringSoon(service.tokenExpiry) && (
        <div className="mt-3 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-center gap-2">
          <svg className="w-4 h-4 text-amber-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <p className="text-xs text-amber-400">Token expires soon. Consider reconnecting.</p>
        </div>
      )}
    </div>
  );
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date));
}

function isTokenExpiringSoon(expiryDate: Date): boolean {
  const now = new Date();
  const expiry = new Date(expiryDate);
  const hoursUntilExpiry = (expiry.getTime() - now.getTime()) / (1000 * 60 * 60);
  return hoursUntilExpiry < 24 && hoursUntilExpiry > 0;
}

export default ServiceConnector;
