/**
 * AiEditor AI 服务配置模块
 *
 * AiEditor 本身不提供配置模型的界面，模型通过构造选项 `ai` 或运行时
 * `setAIService()` 注入。这里把配置收敛到一个模块：供应商预设、本地持久化、
 * 以及生成 AiEditor 可直接消费的 AiServiceConfig。
 *
 * 注意：这是纯前端项目，API Key 只会保存在当前浏览器的 localStorage，
 * 不会上传到任何第三方服务器；请求由浏览器直连所选供应商的 API。
 */

/** 与 AiEditor 内置 AI_PROVIDERS 对齐的预设，extra 的是常见 OpenAI 兼容服务 */
export const AI_PROVIDERS = [
  { id: 'deepseek', name: 'DeepSeek', baseURL: 'https://api.deepseek.com', model: 'deepseek-chat' },
  { id: 'openai', name: 'OpenAI', baseURL: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { id: 'qwen', name: '通义千问', baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', model: 'qwen-plus' },
  { id: 'zhipu', name: '智谱清言', baseURL: 'https://open.bigmodel.cn/api/paas/v4', model: 'glm-4-flash' },
  { id: 'moonshot', name: 'Moonshot', baseURL: 'https://api.moonshot.cn/v1', model: 'moonshot-v1-8k' },
  { id: 'custom', name: '自定义（OpenAI 兼容）', baseURL: '', model: '' }
];

export const AI_CONFIG_KEY = 'mpkj-wx-editor-ai-config';

export function getProvider(id) {
  return AI_PROVIDERS.find((item) => item.id === id) || AI_PROVIDERS[AI_PROVIDERS.length - 1];
}

/** 读取本地配置；返回 null 表示尚未配置 */
export function loadAIConfig() {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) return null;
    const cfg = JSON.parse(raw);
    if (!cfg || !cfg.apiKey || !cfg.provider) return null;
    return {
      provider: cfg.provider,
      apiKey: cfg.apiKey,
      model: cfg.model || getProvider(cfg.provider).model || '',
      baseURL: cfg.baseURL || getProvider(cfg.provider).baseURL || ''
    };
  } catch {
    localStorage.removeItem(AI_CONFIG_KEY);
    return null;
  }
}

export function saveAIConfig(config) {
  localStorage.setItem(AI_CONFIG_KEY, JSON.stringify({
    provider: config.provider,
    apiKey: config.apiKey,
    model: config.model,
    baseURL: config.baseURL,
    savedAt: Date.now()
  }));
}

export function clearAIConfig() {
  localStorage.removeItem(AI_CONFIG_KEY);
}

/**
 * 把本地配置转换成 AiEditor 可接受的 AiServiceConfig。
 * 用 provider 定义对象同时传 baseURL + model，避免内置供应商覆盖自定义值；
 * dangerouslyAllowBrowser 是 openai SDK 在浏览器直连时必需的开关。
 */
export function buildAIServiceConfig(config) {
  if (!config?.apiKey?.trim()) return undefined;
  const provider = config.provider || 'openai';
  const model = config.model?.trim() || getProviderDefault(provider);
  if (!model) return undefined;

  return {
    provider: { id: provider, name: provider, model },
    model,
    apiKey: config.apiKey.trim(),
    baseURL: config.baseURL?.trim() || getProviderBaseURL(provider) || undefined,
    dangerouslyAllowBrowser: true
  };
}

export function getProviderDefault(id) {
  return AI_PROVIDERS.find((p) => p.id === id)?.model || '';
}

export function getProviderBaseURL(id) {
  return AI_PROVIDERS.find((p) => p.id === id)?.baseURL || '';
}
