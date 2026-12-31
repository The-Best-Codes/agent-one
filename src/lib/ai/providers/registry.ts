import { createCohere } from "@ai-sdk/cohere";
import { createDeepInfra } from "@ai-sdk/deepinfra";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createFireworks } from "@ai-sdk/fireworks";
import { createGateway } from "@ai-sdk/gateway";
import { createGoogle } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createMistral } from "@ai-sdk/mistral";
import { createOpenAI } from "@ai-sdk/openai";
import { createPerplexity } from "@ai-sdk/perplexity";
import { createTogetherAI } from "@ai-sdk/togetherai";
import { createXai } from "@ai-sdk/xai";

import { AGENT_ONE_CLIENT_HEADERS } from "./agent-one-headers";
import { createAnthropicFactory, getAnthropic } from "./factories/anthropic";
import { createNativeFactory, type ProviderFactory } from "./factories/native";
import { createOpenAICompatibleFactory } from "./factories/openai-compatible";
import { getOpenRouter } from "./factories/openrouter";

type ProviderEntry = { id: string; label: string; storageKey?: string } & (
  | { baseURL: string }
  | { factory: ProviderFactory }
);

const PROVIDERS = [
  {
    id: "agent-one",
    label: "AgentOne",
    factory: createOpenAICompatibleFactory(
      "agent-one",
      "https://www.agent-one.dev/api/openai-compat/v1",
      AGENT_ONE_CLIENT_HEADERS,
      {
        emptyApiKey: "not-authenticated",
      },
    ),
  },
  { id: "302ai", label: "302.AI", baseURL: "https://api.302.ai/v1" },
  { id: "abacus", label: "Abacus", baseURL: "https://routellm.abacus.ai/v1" },
  { id: "abliteratedllm", label: "AbliteratedLLM", baseURL: "https://api.abliteratedllm.dev/v1" },
  {
    id: "abliteration-ai",
    label: "Abliteration.ai",
    storageKey: "ABLIT_KEY",
    baseURL: "https://api.abliteration.ai/v1",
  },
  { id: "above", label: "Above", baseURL: "https://api.above.dev/v1" },
  { id: "adzuki", label: "Adzuki AI", baseURL: "https://adzukiai.com/v1" },
  { id: "agentrouter", label: "AgentRouter", baseURL: "https://agentrouter.org/v1" },
  { id: "agnes", label: "Agnes", baseURL: "https://apihub.agnes-ai.com/v1" },
  { id: "ai-router", label: "AI-ROUTER", baseURL: "https://api.ai-router.dev/v1" },
  { id: "aiand", label: "ai&", baseURL: "https://api.aiand.com/v1" },
  { id: "aigateway", label: "AIgateway", baseURL: "https://api.aigateway.sh/v1" },
  { id: "aigrow", label: "AIGROW", baseURL: "https://aigrow.gg/v1" },
  { id: "aihubmix", label: "AIHubMix", baseURL: "https://aihubmix.com/v1" },
  { id: "aimlapi", label: "AI/ML API", baseURL: "https://api.aimlapi.com/v1" },
  { id: "ainetcafe", label: "ainetcafe", baseURL: "https://microquickjs.com/v1" },
  { id: "aion", label: "Aion", baseURL: "https://api.aionlabs.ai/v1" },
  { id: "aipg", label: "AI Power Grid", baseURL: "https://api.aipowergrid.io/v1" },
  { id: "aki-io", label: "AKI.IO", baseURL: "https://aki.io/openai/v1" },
  {
    id: "alibaba-cn",
    label: "Alibaba (China)",
    storageKey: "DASHSCOPE_API_KEY",
    baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
  },
  {
    id: "alibaba-coding-plan",
    label: "Alibaba Coding Plan",
    baseURL: "https://coding-intl.dashscope.aliyuncs.com/v1",
  },
  {
    id: "alibaba-coding-plan-cn",
    label: "Alibaba Coding Plan (China)",
    baseURL: "https://coding.dashscope.aliyuncs.com/v1",
  },
  { id: "ambient", label: "Ambient", baseURL: "https://api.ambient.xyz/v1" },
  { id: "anonrouter", label: "AnonRouter", baseURL: "https://api.anonrouter.ai/v1" },
  { id: "ant-ling", label: "Ant Ling", baseURL: "https://api.ant-ling.com/v1" },
  { id: "anthropic", label: "Anthropic", factory: getAnthropic },
  { id: "anyapi", label: "AnyAPI", baseURL: "https://api.anyapi.ai/v1" },
  { id: "api-airforce", label: "Api.Airforce", baseURL: "https://api.airforce/v1" },
  { id: "apiko", label: "APIKO", baseURL: "https://api.apiko.app/v1" },
  { id: "auriko", label: "Auriko", baseURL: "https://api.auriko.ai/v1" },
  { id: "avian", label: "avian", baseURL: "https://api.avian.io/v1/" },
  { id: "baseten", label: "Baseten", baseURL: "https://inference.baseten.co/v1" },
  { id: "bazaarlink", label: "BazaarLink", baseURL: "https://api.bazaarlink.ai/v1" },
  { id: "bee", label: "Bee by HEOSSI", baseURL: "https://api.bee.heossi.com/bee" },
  { id: "berget", label: "Berget.AI", baseURL: "https://api.berget.ai/v1" },
  {
    id: "bigmodel",
    label: "BigModel",
    storageKey: "ZHIPU_API_KEY",
    baseURL: "https://open.bigmodel.cn/api/paas/v4",
  },
  { id: "bothub", label: "BotHub", baseURL: "https://openai.bothub.ru/v1" },
  { id: "boundless", label: "Boundless", baseURL: "https://api.inference.boundless.network/v1" },
  { id: "bumo", label: "Bumo Router", baseURL: "https://router.bumo.ai/v1" },
  {
    id: "cerebras",
    label: "Cerebras",
    factory: createOpenAICompatibleFactory("cerebras", "https://api.cerebras.ai/v1", {
      "X-Cerebras-3rd-Party-Integration": "Vercel AI SDK",
    }),
  },
  { id: "cheapaimodel", label: "cheapaimodel", baseURL: "https://api.cheapaimodel.ai/v1" },
  { id: "cheapest-token", label: "CheapestToken", baseURL: "https://api.cheapest-token.com/v1" },
  { id: "cheapllm", label: "cheapllm.shop", baseURL: "https://cheapllm.shop/v1" },
  { id: "chutes", label: "Chutes", baseURL: "https://llm.chutes.ai/v1" },
  { id: "cline", label: "Cline", baseURL: "https://api.cline.bot/api/v1" },
  { id: "cloudcode", label: "CloudCode.ONE", baseURL: "https://api.cloudcode.one/v1" },
  {
    id: "cloudferro-sherlock",
    label: "CloudFerro Sherlock",
    baseURL: "https://api-sherlock.cloudferro.com/openai/v1/",
  },
  { id: "cohere", label: "Cohere", factory: createNativeFactory(createCohere) },
  {
    id: "commandcode",
    label: "CommandCode",
    storageKey: "CMD_API_KEY",
    baseURL: "https://api.commandcode.ai/provider/v1",
  },
  { id: "concentrate", label: "Concentrate", baseURL: "https://api.concentrate.ai/v1" },
  {
    id: "confidential-ai",
    label: "Confidential AI",
    storageKey: "CONFIDENTIAL_API_KEY",
    baseURL: "https://api.confidential.ai/v1",
  },
  {
    id: "coralbricks",
    label: "CoralBricks",
    storageKey: "CORAL_API_KEY",
    baseURL: "https://inference.coralbricks.ai/v1",
  },
  { id: "cortecs", label: "Cortecs", baseURL: "https://api.cortecs.ai/v1" },
  { id: "crossmodel", label: "CrossModel", baseURL: "https://api.crossmodel.ai/v1" },
  { id: "daoxe", label: "DaoXE", baseURL: "https://daoxe.com/v1" },
  { id: "deepinfra", label: "DeepInfra", factory: createNativeFactory(createDeepInfra) },
  { id: "deepseek", label: "DeepSeek", factory: createNativeFactory(createDeepSeek) },
  {
    id: "digitalocean",
    label: "DigitalOcean",
    storageKey: "DIGITALOCEAN_ACCESS_TOKEN",
    baseURL: "https://inference.do-ai.run/v1",
  },
  { id: "dinference", label: "DInference", baseURL: "https://api.dinference.com/v1" },
  { id: "dothoosh", label: "DotHoosh", baseURL: "https://gateway.dothoosh.com/v1" },
  { id: "doubleword", label: "Doubleword", baseURL: "https://api.doubleword.ai/v1" },
  { id: "echo", label: "Echo", baseURL: "https://echo.tracerml.ai/v1" },
  { id: "edenai", label: "Eden AI", baseURL: "https://api.edenai.run/v3" },
  { id: "electronhub", label: "ElectronHub", baseURL: "https://api.electronhub.ai/v1" },
  { id: "empiriolabs", label: "EmpirioLabs AI", baseURL: "https://api.empiriolabs.ai/v1" },
  { id: "engy", label: "Engy", baseURL: "https://api.engy.ai/v1" },
  { id: "entrim", label: "Entrim", baseURL: "https://api.entrim.ai/v1" },
  { id: "ezkielyna", label: "Ezkielyna", baseURL: "https://api.ezkielyna.store/v1" },
  { id: "fastino", label: "Fastino", baseURL: "https://api.fastino.ai/v1" },
  { id: "fastrouter", label: "FastRouter", baseURL: "https://go.fastrouter.ai/api/v1" },
  {
    id: "fireworks-ai",
    label: "Fireworks AI",
    storageKey: "FIREWORKS_API_KEY",
    factory: createNativeFactory(createFireworks),
  },
  { id: "fortytwo", label: "Fortytwo", baseURL: "https://api.fortytwo.network/v1" },
  {
    id: "freemodel",
    label: "FreeModel",
    factory: createAnthropicFactory("https://cc.freemodel.dev/v1"),
  },
  {
    id: "friendli",
    label: "Friendli",
    storageKey: "FRIENDLI_TOKEN",
    baseURL: "https://api.friendli.ai/serverless/v1",
  },
  { id: "gisoo", label: "Gisoo", baseURL: "https://gisoo.pro/api/v1" },
  {
    id: "github-copilot",
    label: "GitHub Copilot",
    storageKey: "GITHUB_TOKEN",
    baseURL: "https://api.githubcopilot.com",
  },
  { id: "gmicloud", label: "GMI Cloud", baseURL: "https://api.gmi-serving.com/v1" },
  {
    id: "google",
    label: "Google Generative AI",
    storageKey: "GOOGLE_GENERATIVE_AI_API_KEY",
    factory: createNativeFactory(createGoogle),
  },
  { id: "groq", label: "Groq", factory: createNativeFactory(createGroq) },
  { id: "helicone", label: "Helicone", baseURL: "https://ai-gateway.helicone.ai/v1" },
  { id: "hostinger-router", label: "Hostinger Router", baseURL: "https://router.hostinger.com/v1" },
  { id: "hpc-ai", label: "HPC-AI", baseURL: "https://api.hpc-ai.com/inference/v1" },
  { id: "hubris", label: "Hubris", baseURL: "https://api.hubris.pw/v1" },
  {
    id: "huggingface",
    label: "Hugging Face",
    storageKey: "HF_TOKEN",
    baseURL: "https://router.huggingface.co/v1",
  },
  { id: "humain", label: "HUMAIN", baseURL: "https://api.node.humainaic.com/v1" },
  { id: "hyper", label: "Hyper by Charm", baseURL: "https://hyper.charm.land/v1" },
  { id: "impossibl", label: "Impossibl", baseURL: "https://api.impossibl.com/v1" },
  { id: "inceptron", label: "Inceptron", baseURL: "https://api.inceptron.io/v1" },
  { id: "inco", label: "Inco", baseURL: "https://api.inco.ai/v1" },
  { id: "infer", label: "Infer by Flow7", baseURL: "https://infer.flow7.org/v1" },
  { id: "inferall", label: "InferAll", baseURL: "https://api.inferall.ai/v1" },
  { id: "inference", label: "Inference.net", baseURL: "https://api.inference.net/v1" },
  { id: "inferenceapis", label: "Inference APIs", baseURL: "https://api.inferenceapis.com/v1" },
  { id: "inferris", label: "Inferris", baseURL: "https://api.inferris.ai/v1" },
  { id: "infersia", label: "Infersia", baseURL: "https://api.infersia.com/v1" },
  {
    id: "io-net",
    label: "IO.NET",
    storageKey: "IOINTELLIGENCE_API_KEY",
    baseURL: "https://api.intelligence.io.solutions/api/v1",
  },
  { id: "isoquant", label: "Isoquant", baseURL: "https://api.isoquant.ai/v1" },
  { id: "iteracompute", label: "IteraCompute", baseURL: "https://api.iteracompute.com/v1" },
  { id: "jalapeno", label: "Jalapeno Cloud", baseURL: "https://api.jalapeno-cloud.ai/v1" },
  { id: "jiekou", label: "Jiekou.AI", baseURL: "https://api.jiekou.ai/openai" },
  { id: "joingonka", label: "JoinGonka", baseURL: "https://gate.joingonka.ai/v1" },
  { id: "jzstoken", label: "JZSTOKEN", baseURL: "https://jzstoken.com/api/v1" },
  { id: "keln", label: "Keln", baseURL: "https://api.keln.ai/v1" },
  { id: "kenari", label: "Kenari", baseURL: "https://kenari.id/v1" },
  { id: "kilo", label: "Kilo Gateway", baseURL: "https://api.kilo.ai/api/gateway" },
  { id: "kimchi", label: "Kimchi Inference", baseURL: "https://llm.kimchi.dev/openai/v1" },
  { id: "kiosapi", label: "KiosAPI", baseURL: "https://kiosapi.com/v1" },
  { id: "kitani", label: "Kitani", baseURL: "https://api.kitani.ai/v1" },
  { id: "klavo", label: "Klavo AI", baseURL: "https://api.klavo.ru/v1" },
  { id: "kosmik", label: "Kosmik Compute", baseURL: "https://api.koscompute.com/v1" },
  { id: "kunavo", label: "Kunavo", baseURL: "https://api.kunavo.com/v1" },
  {
    id: "liquid",
    label: "Architect Inference",
    baseURL: "https://router.inference.ai.exchange/v1",
  },
  { id: "literouter", label: "LiteRouter", baseURL: "https://api.literouter.com/v1" },
  { id: "llmgateway", label: "LLM Gateway", baseURL: "https://api.llmgateway.io/v1" },
  { id: "llmtr", label: "LLMTR", baseURL: "https://llmtr.com/v1" },
  { id: "logits", label: "Logits", baseURL: "https://api.logits.com/v1" },
  { id: "longcat", label: "LongCat", baseURL: "https://api.longcat.chat/openai" },
  { id: "lowrouter", label: "LowRouter", baseURL: "https://api.lowrouter.ai/v1" },
  { id: "lucidquery", label: "LucidQuery", baseURL: "https://api.lucidquery.com/v1" },
  { id: "mallard", label: "Mallard AI", baseURL: "https://api.mallardai.co.uk/v1" },
  { id: "meganova", label: "MegaNova", baseURL: "https://api.meganova.ai/v1" },
  { id: "melious", label: "Melious", baseURL: "https://api.melious.ai/v1" },
  { id: "meragpt", label: "meraGPT", baseURL: "https://meragpt.com/v1" },
  { id: "meta", label: "Meta", storageKey: "MUSE_API_KEY", baseURL: "https://api.meta.ai/v1" },
  { id: "mistral", label: "Mistral", factory: createNativeFactory(createMistral) },
  { id: "mixlayer", label: "Mixlayer", baseURL: "https://models.mixlayer.ai/v1" },
  { id: "mnn", label: "MNN", baseURL: "https://api.mnnai.ru/v1" },
  { id: "moark", label: "Moark", baseURL: "https://moark.com/v1" },
  {
    id: "modal",
    label: "Modal",
    storageKey: "MODAL_PROXY_TOKEN",
    baseURL: "https://inference.us-west.modal.direct/v1",
  },
  { id: "modelis", label: "Modelis", baseURL: "https://modelishub.com/v1" },
  { id: "modelscope", label: "ModelScope", baseURL: "https://api-inference.modelscope.cn/v1" },
  { id: "moneo", label: "Moneo", baseURL: "https://api.moneo.one/v1" },
  { id: "morse", label: "Morse", baseURL: "https://inference.trymorse.ai/v1" },
  { id: "munito", label: "Munito AI", baseURL: "https://api.munito.ai/inference/v1" },
  { id: "munito-eu", label: "Munito AI (EU)", baseURL: "https://api.eu.munito.ai/inference/v1" },
  { id: "naga", label: "Naga", baseURL: "https://api.naga.ac/v1" },
  { id: "nano-gpt", label: "NanoGPT", baseURL: "https://nano-gpt.com/api/v1" },
  { id: "nararouter", label: "NaraRouter", baseURL: "https://router.bynara.id/v1" },
  { id: "nearai", label: "NEAR AI Cloud", baseURL: "https://cloud-api.near.ai/v1" },
  {
    id: "nebius",
    label: "Nebius Token Factory",
    baseURL: "https://api.tokenfactory.nebius.com/v1",
  },
  { id: "neuralwatt", label: "Neuralwatt", baseURL: "https://api.neuralwatt.com/v1" },
  { id: "nodecode", label: "Nodecode", baseURL: "https://api.nodecode.ai/v1" },
  { id: "nokeep", label: "nokeep", baseURL: "https://nokeep.ai/v1" },
  { id: "nous-portal", label: "Nous Portal", baseURL: "https://inference-api.nousresearch.com/v1" },
  { id: "novita", label: "Novita", baseURL: "https://api.novita.ai/openai" },
  { id: "nvidia", label: "Nvidia", baseURL: "https://integrate.api.nvidia.com/v1" },
  { id: "oathbreaker", label: "Oathbreaker AI", baseURL: "https://oathbreaker.ai/v1" },
  {
    id: "obscurify-ai",
    label: "Obscurify.ai",
    storageKey: "OBSCURIFY_API_KEY",
    baseURL: "https://obscurify.ai/v1",
  },
  { id: "ofox", label: "Ofox", baseURL: "https://api.ofox.ai/v1" },
  { id: "ollama-cloud", label: "Ollama Cloud", baseURL: "https://ollama.com/v1" },
  { id: "openai", label: "OpenAI", factory: createNativeFactory(createOpenAI) },
  {
    id: "opencode-zen",
    label: "OpenCode Zen",
    factory: createOpenAICompatibleFactory(
      "opencode-zen",
      "https://opencode.ai/zen/v1",
      undefined,
      {
        emptyApiKey: "public",
      },
    ),
  },
  { id: "openrouter", label: "OpenRouter", factory: getOpenRouter },
  { id: "opper", label: "Opper", baseURL: "https://api.opper.ai/v3/compat" },
  { id: "orcarouter", label: "OrcaRouter", baseURL: "https://api.orcarouter.ai/v1" },
  {
    id: "ovhcloud",
    label: "OVHcloud AI Endpoints",
    baseURL: "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1",
  },
  { id: "perplexity", label: "Perplexity", factory: createNativeFactory(createPerplexity) },
  {
    id: "phala",
    label: "Phala",
    storageKey: "PHALA_AI_API_KEY",
    baseURL: "https://inference.phala.com/v1",
  },
  { id: "phase", label: "Phase Router", baseURL: "https://router.phase.xyz/v1" },
  { id: "poe", label: "Poe", baseURL: "https://api.poe.com/v1" },
  { id: "powerspring", label: "Powerspring", baseURL: "https://api.powerspring.eu/v1" },
  { id: "prime", label: "Prime Intellect", baseURL: "https://api.pinference.ai/api/v1" },
  {
    id: "proxystacks",
    label: "ProxyStacks Relay",
    storageKey: "RELAY_API_KEY",
    baseURL: "https://proxystacks.com/v1",
  },
  {
    id: "qihang-ai",
    label: "QiHang AI",
    storageKey: "QIHANG_API_KEY",
    baseURL: "https://api.qhaigc.net/v1",
  },
  { id: "qiniu", label: "Qiniu", baseURL: "https://api.qnaigc.com/v1" },
  {
    id: "quiver",
    label: "Quiver",
    storageKey: "QUIVER_AI_API_KEY",
    baseURL: "https://api.quiver.ai/v1",
  },
  { id: "rayline", label: "Rayline", factory: createAnthropicFactory("https://api.rayline.ai/v1") },
  {
    id: "regolo-ai",
    label: "Regolo AI",
    storageKey: "REGOLO_API_KEY",
    baseURL: "https://api.regolo.ai/v1",
  },
  { id: "requesty", label: "Requesty", baseURL: "https://router.requesty.ai/v1" },
  { id: "routing-run", label: "routing.run", baseURL: "https://api.routing.run/v1" },
  { id: "ruapi", label: "RuAPI", baseURL: "https://www.ruapi.ai/v1" },
  { id: "runcrate", label: "Runcrate", baseURL: "https://api.runcrate.ai/v1" },
  { id: "sagg", label: "SAGG", baseURL: "https://api.privatedeskai.com/v1" },
  { id: "sakana", label: "Sakana", baseURL: "https://api.sakana.ai/v1" },
  { id: "salad-cloud", label: "SaladCloud AI Gateway", baseURL: "https://ai.salad.cloud/v1" },
  { id: "sambanova", label: "SambaNova", baseURL: "https://api.sambanova.ai/v1" },
  { id: "sandbase", label: "SandBase", baseURL: "https://api.sandbase.ai/v1" },
  { id: "sarvam", label: "Sarvam AI", baseURL: "https://api.sarvam.ai/v2" },
  { id: "saygm", label: "SayGM", baseURL: "https://api.saygm.com/v1" },
  { id: "scaleway", label: "Scaleway", baseURL: "https://api.scaleway.ai/v1" },
  { id: "scx-ai", label: "SCX.ai", storageKey: "SCX_API_KEY", baseURL: "https://api.scx.ai/v1" },
  { id: "sea-lion", label: "SEA-LION", baseURL: "https://api.sea-lion.ai/v1" },
  {
    id: "sensenova-token-plan",
    label: "SenseNova Token Plan",
    storageKey: "SENSENOVA_API_KEY",
    baseURL: "https://token.sensenova.ai/v1",
  },
  { id: "sokkan", label: "SOKKAN Router", baseURL: "https://router.sokkan.ch/v1" },
  { id: "sparrowcodes", label: "SparrowCodes", baseURL: "https://api.sparrowcodes.com/v1" },
  { id: "speka", label: "Speka", baseURL: "https://speka.me/v1" },
  { id: "standardcompute", label: "Standard Compute", baseURL: "https://api.stdcmpt.com/v1" },
  { id: "steadyrouter", label: "SteadyRouter", baseURL: "https://api.steadyrouter.com/v1" },
  {
    id: "submodel",
    label: "SubModel",
    storageKey: "SUBMODEL_INSTAGEN_ACCESS_KEY",
    baseURL: "https://llm.submodel.ai/v1",
  },
  { id: "subq", label: "SubQ", baseURL: "https://api.subq.ai/v1" },
  { id: "synthetic", label: "Synthetic", baseURL: "https://api.synthetic.new/openai/v1" },
  { id: "synthorai", label: "Synthorai", baseURL: "https://synthorai.io/v1" },
  { id: "tapix", label: "Tapix AI", baseURL: "https://tapixai.com/v1" },
  { id: "teamorouter", label: "TeamoRouter", baseURL: "https://api.teamorouter.com/v1" },
  { id: "teapot-router", label: "Teapot Router", baseURL: "https://api.teapotrouter.com/v1" },
  {
    id: "tetrate",
    label: "Tetrate Agent Router Service",
    storageKey: "TARS_API_KEY",
    baseURL: "https://api.router.tetrate.ai/v1/",
  },
  {
    id: "the-grid-ai",
    label: "The Grid",
    storageKey: "THEGRID_API_KEY",
    baseURL: "https://api.thegrid.ai/v1",
  },
  { id: "tinfoil", label: "Tinfoil", baseURL: "https://inference.tinfoil.sh/v1" },
  { id: "toapis", label: "ToAPIs", baseURL: "https://toapis.com/v1" },
  { id: "togetherai", label: "Together AI", factory: createNativeFactory(createTogetherAI) },
  { id: "tokengo", label: "TokenGo", baseURL: "https://api.tokengo.com/v1" },
  { id: "tokenharbor", label: "Token Harbor", baseURL: "https://tokenharbor.ai/v1" },
  { id: "tokenify", label: "Tokenify", baseURL: "https://api.tokenify.dev/v1" },
  { id: "tokenlab", label: "TokenLab", baseURL: "https://api.tokenlab.sh/v1" },
  { id: "tokenrouter", label: "TokenRouter", baseURL: "https://api.tokenrouter.com/v1" },
  { id: "tokenwatt", label: "TokenWatt", baseURL: "https://api.tokenwatt.io/v1" },
  { id: "trustedrouter", label: "TrustedRouter", baseURL: "https://api.trustedrouter.com/v1" },
  { id: "trustedtokens", label: "TrustedTokens", baseURL: "https://api.trustedtokens.eu/v1" },
  { id: "typhoon", label: "Typhoon", baseURL: "https://api.opentyphoon.ai/v1" },
  { id: "umans-ai", label: "Umans AI", baseURL: "https://api.code.umans.ai/v1" },
  {
    id: "uncensuredai",
    label: "UncensuredAI",
    storageKey: "UNCENSURED_API_KEY",
    baseURL: "https://uncensuredai.com/v1",
  },
  { id: "unorouter", label: "UnoRouter", baseURL: "https://api.unorouter.com/v1" },
  { id: "unrestricted", label: "Unrestricted", baseURL: "https://api.unrestricted.sh/v1" },
  { id: "uplinkswitch", label: "UplinkSwitch", baseURL: "https://api.uplinkswitch.com/v1" },
  { id: "vancine", label: "Vancine", baseURL: "https://vancine.com/v1" },
  { id: "venice", label: "Venice AI", baseURL: "https://api.venice.ai/api/v1" },
  {
    id: "vercel",
    label: "Vercel AI Gateway",
    storageKey: "AI_GATEWAY_API_KEY",
    factory: createNativeFactory(createGateway),
  },
  {
    id: "vispark",
    label: "Vispark",
    storageKey: "VISPARK_LAB_API_KEY",
    baseURL: "https://api.lab.vispark.in/v1",
  },
  { id: "vivgrid", label: "Vivgrid", baseURL: "https://api.vivgrid.com/v1" },
  {
    id: "void-ai",
    label: "Void AI",
    storageKey: "VOID_API_KEY",
    baseURL: "https://api.voidai.app/v1",
  },
  { id: "vultr", label: "Vultr Inference", baseURL: "https://api.vultrinference.com/v1" },
  { id: "wafer-ai", label: "Wafer", baseURL: "https://pass.wafer.ai/v1" },
  { id: "wallaby", label: "Wallaby", baseURL: "https://api.wallabytoken.com/v1" },
  { id: "wally", label: "Wally", baseURL: "https://inference.runanywhere.ai/v1" },
  { id: "wandb", label: "Weights & Biases", baseURL: "https://api.inference.wandb.ai/v1" },
  { id: "xai", label: "xAI", factory: createNativeFactory(createXai) },
  { id: "xiaomi", label: "Xiaomi MiMo", baseURL: "https://api.xiaomimimo.com/v1" },
  { id: "xpersona", label: "Xpersona", baseURL: "https://www.xpersona.co/v1" },
  { id: "xxapi", label: "xxapi", baseURL: "https://xxapi.ai/v1" },
  { id: "zai", label: "Z.ai", baseURL: "https://api.z.ai/api/paas/v4" },
  {
    id: "zenifra",
    label: "Zenifra",
    storageKey: "ZENIFRA_AI_KEY",
    baseURL: "https://ai.zenifra.com/v1",
  },
  { id: "zenmux", label: "ZenMux", baseURL: "https://zenmux.ai/api/v1" },
  { id: "zerogpu", label: "ZeroGPU", baseURL: "https://api.zerogpu.ai/v1" },
  { id: "zylo", label: "Zylo", baseURL: "https://api.zyloai.net/v1" },
] as const satisfies readonly ProviderEntry[];

export type ProviderId = (typeof PROVIDERS)[number]["id"];

export interface ProviderDefinition {
  id: ProviderId;
  label: string;
  storageKey: string;
  envKey: string;
  factory: ProviderFactory;
}

function defineProvider(entry: ProviderEntry & { id: ProviderId }): ProviderDefinition {
  const { id, label } = entry;
  const storageKey = entry.storageKey ?? `${id.toUpperCase().replaceAll("-", "_")}_API_KEY`;

  return {
    id,
    label,
    storageKey,
    envKey: id === "agent-one" ? storageKey : `AGENT_ONE_${storageKey}`,
    factory: "factory" in entry ? entry.factory : createOpenAICompatibleFactory(id, entry.baseURL),
  };
}

export const PROVIDER_REGISTRY = PROVIDERS.map(defineProvider);

const providersById = new Map(PROVIDER_REGISTRY.map((provider) => [provider.id, provider]));

export function getProviderById(id: ProviderId): ProviderDefinition {
  const provider = providersById.get(id);
  if (!provider) {
    throw new Error(`Unknown provider: ${id}`);
  }

  return provider;
}

export function getEnvApiKey(providerId: ProviderId): string | undefined {
  return import.meta.env[getProviderById(providerId).envKey] as string | undefined;
}

export function getEffectiveApiKey(providerId: ProviderId, storedKey: string): string {
  return storedKey || getEnvApiKey(providerId) || "";
}

export function hasApiKey(providerId: ProviderId, storedKey: string): boolean {
  return Boolean(storedKey || getEnvApiKey(providerId));
}

export function hasEnvKey(providerId: ProviderId): boolean {
  return Boolean(getEnvApiKey(providerId));
}
