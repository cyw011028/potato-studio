window.__RUNTIME_CONFIG__ = {
  brand: 'Zaojing Studio',
  agentUrl: '/agent-api',
  agentToken: 'potato-agent-local-token',
  channel: {
    id: 'potato-pool',
    baseUrl: '/pool-api',
    apiKey: 'potato-pool-local-key',
    models: [
      { name: 'muse-image', capability: 'image' },
      { name: 'muse-video', capability: 'video' }
    ]
  },
  protocolChannel: {
    id: 'potato-protocol',
    baseUrl: '/protocol-api',
    apiKey: 'potato-pool-local-key',
    models: [
      { name: 'muse-image', capability: 'image' }
    ]
  },
  publisherKey: 'potato-pub-local-key',
  pipelineUrl: '/pipeline',
  promptsUrl: '/prompts-api'
};
