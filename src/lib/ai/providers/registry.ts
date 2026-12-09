import type { LanguageModel } from "ai";

import { AGENT_ONE_CLIENT_HEADERS } from "./agent-one-headers";
import { createAnthropicFactory, getAnthropic } from "./factories/anthropic";
import { getCohere } from "./factories/cohere";
import { getDeepInfra } from "./factories/deepinfra";
import { getDeepSeek } from "./factories/deepseek";
import { getFireworks } from "./factories/fireworks";
import { getGoogle } from "./factories/google";
import { getGroq } from "./factories/groq";
import { getMistral } from "./factories/mistral";
import { getOpenAI } from "./factories/openai";
import { createOpenAICompatibleFactory } from "./factories/openai-compatible";
import { getOpenRouter } from "./factories/openrouter";
import { getPerplexity } from "./factories/perplexity";
import { getTogetherAI } from "./factories/togetherai";
import { getVercel } from "./factories/vercel";
import { getXai } from "./factories/xai";

const getAgentOne = createOpenAICompatibleFactory(
  "agent-one",
  "https://www.agent-one.dev/api/openai-compat/v1",
  AGENT_ONE_CLIENT_HEADERS,
  {
    emptyApiKey: "not-authenticated",
  },
);
const get302AI = createOpenAICompatibleFactory("302ai", "https://api.302.ai/v1");
const getAbacus = createOpenAICompatibleFactory("abacus", "https://routellm.abacus.ai/v1");
const getAbliteratedllm = createOpenAICompatibleFactory(
  "abliteratedllm",
  "https://api.abliteratedllm.dev/v1",
);
const getAbliterationAI = createOpenAICompatibleFactory(
  "abliteration-ai",
  "https://api.abliteration.ai/v1",
);
const getAbove = createOpenAICompatibleFactory("above", "https://api.above.dev/v1");
const getAdzuki = createOpenAICompatibleFactory("adzuki", "https://adzukiai.com/v1");
const getAgentrouter = createOpenAICompatibleFactory("agentrouter", "https://agentrouter.org/v1");
const getAgnes = createOpenAICompatibleFactory("agnes", "https://apihub.agnes-ai.com/v1");
const getAiRouter = createOpenAICompatibleFactory("ai-router", "https://api.ai-router.dev/v1");
const getAiand = createOpenAICompatibleFactory("aiand", "https://api.aiand.com/v1");
const getAigateway = createOpenAICompatibleFactory("aigateway", "https://api.aigateway.sh/v1");
const getAigrow = createOpenAICompatibleFactory("aigrow", "https://aigrow.gg/v1");
const getAihubmix = createOpenAICompatibleFactory("aihubmix", "https://aihubmix.com/v1");
const getAimlapi = createOpenAICompatibleFactory("aimlapi", "https://api.aimlapi.com/v1");
const getAinetcafe = createOpenAICompatibleFactory("ainetcafe", "https://microquickjs.com/v1");
const getAion = createOpenAICompatibleFactory("aion", "https://api.aionlabs.ai/v1");
const getAipg = createOpenAICompatibleFactory("aipg", "https://api.aipowergrid.io/v1");
const getAkiIo = createOpenAICompatibleFactory("aki-io", "https://aki.io/openai/v1");
const getAlibabaCn = createOpenAICompatibleFactory(
  "alibaba-cn",
  "https://dashscope.aliyuncs.com/compatible-mode/v1",
);
const getAlibabaCodingPlan = createOpenAICompatibleFactory(
  "alibaba-coding-plan",
  "https://coding-intl.dashscope.aliyuncs.com/v1",
);
const getAlibabaCodingPlanCn = createOpenAICompatibleFactory(
  "alibaba-coding-plan-cn",
  "https://coding.dashscope.aliyuncs.com/v1",
);
const getAmbient = createOpenAICompatibleFactory("ambient", "https://api.ambient.xyz/v1");
const getAnonrouter = createOpenAICompatibleFactory("anonrouter", "https://api.anonrouter.ai/v1");
const getAntLing = createOpenAICompatibleFactory("ant-ling", "https://api.ant-ling.com/v1");
const getAnyapi = createOpenAICompatibleFactory("anyapi", "https://api.anyapi.ai/v1");
const getApiAirforce = createOpenAICompatibleFactory("api-airforce", "https://api.airforce/v1");
const getApiko = createOpenAICompatibleFactory("apiko", "https://api.apiko.app/v1");
const getAuriko = createOpenAICompatibleFactory("auriko", "https://api.auriko.ai/v1");
const getAvian = createOpenAICompatibleFactory("avian", "https://api.avian.io/v1/");
const getBaseten = createOpenAICompatibleFactory("baseten", "https://inference.baseten.co/v1");
const getBazaarlink = createOpenAICompatibleFactory("bazaarlink", "https://api.bazaarlink.ai/v1");
const getBee = createOpenAICompatibleFactory("bee", "https://api.bee.heossi.com/bee");
const getBerget = createOpenAICompatibleFactory("berget", "https://api.berget.ai/v1");
const getBigmodel = createOpenAICompatibleFactory(
  "bigmodel",
  "https://open.bigmodel.cn/api/paas/v4",
);
const getBothub = createOpenAICompatibleFactory("bothub", "https://openai.bothub.ru/v1");
const getBoundless = createOpenAICompatibleFactory(
  "boundless",
  "https://api.inference.boundless.network/v1",
);
const getBumo = createOpenAICompatibleFactory("bumo", "https://router.bumo.ai/v1");
const getCerebras = createOpenAICompatibleFactory("cerebras", "https://api.cerebras.ai/v1", {
  "X-Cerebras-3rd-Party-Integration": "Vercel AI SDK",
});
const getCheapaimodel = createOpenAICompatibleFactory(
  "cheapaimodel",
  "https://api.cheapaimodel.ai/v1",
);
const getCheapestToken = createOpenAICompatibleFactory(
  "cheapest-token",
  "https://api.cheapest-token.com/v1",
);
const getCheapllm = createOpenAICompatibleFactory("cheapllm", "https://cheapllm.shop/v1");
const getChutes = createOpenAICompatibleFactory("chutes", "https://llm.chutes.ai/v1");
const getCline = createOpenAICompatibleFactory("cline", "https://api.cline.bot/api/v1");
const getCloudcode = createOpenAICompatibleFactory("cloudcode", "https://api.cloudcode.one/v1");
const getCloudferroSherlock = createOpenAICompatibleFactory(
  "cloudferro-sherlock",
  "https://api-sherlock.cloudferro.com/openai/v1/",
);
const getCommandcode = createOpenAICompatibleFactory(
  "commandcode",
  "https://api.commandcode.ai/provider/v1",
);
const getConcentrate = createOpenAICompatibleFactory(
  "concentrate",
  "https://api.concentrate.ai/v1",
);
const getConfidentialAi = createOpenAICompatibleFactory(
  "confidential-ai",
  "https://api.confidential.ai/v1",
);
const getCoralbricks = createOpenAICompatibleFactory(
  "coralbricks",
  "https://inference.coralbricks.ai/v1",
);
const getCortecs = createOpenAICompatibleFactory("cortecs", "https://api.cortecs.ai/v1");
const getCrossmodel = createOpenAICompatibleFactory("crossmodel", "https://api.crossmodel.ai/v1");
const getDaoxe = createOpenAICompatibleFactory("daoxe", "https://daoxe.com/v1");
const getDigitalocean = createOpenAICompatibleFactory(
  "digitalocean",
  "https://inference.do-ai.run/v1",
);
const getDinference = createOpenAICompatibleFactory("dinference", "https://api.dinference.com/v1");
const getDothoosh = createOpenAICompatibleFactory("dothoosh", "https://gateway.dothoosh.com/v1");
const getDoubleword = createOpenAICompatibleFactory("doubleword", "https://api.doubleword.ai/v1");
const getEcho = createOpenAICompatibleFactory("echo", "https://echo.tracerml.ai/v1");
const getEdenai = createOpenAICompatibleFactory("edenai", "https://api.edenai.run/v3");
const getElectronhub = createOpenAICompatibleFactory(
  "electronhub",
  "https://api.electronhub.ai/v1",
);
const getEmpiriolabs = createOpenAICompatibleFactory(
  "empiriolabs",
  "https://api.empiriolabs.ai/v1",
);
const getEngy = createOpenAICompatibleFactory("engy", "https://api.engy.ai/v1");
const getEntrim = createOpenAICompatibleFactory("entrim", "https://api.entrim.ai/v1");
const getEzkielyna = createOpenAICompatibleFactory("ezkielyna", "https://api.ezkielyna.store/v1");
const getFastino = createOpenAICompatibleFactory("fastino", "https://api.fastino.ai/v1");
const getFastRouter = createOpenAICompatibleFactory(
  "fastrouter",
  "https://go.fastrouter.ai/api/v1",
);
const getFortytwo = createOpenAICompatibleFactory("fortytwo", "https://api.fortytwo.network/v1");
const getFreemodel = createAnthropicFactory("https://cc.freemodel.dev/v1");
const getFriendli = createOpenAICompatibleFactory(
  "friendli",
  "https://api.friendli.ai/serverless/v1",
);
const getGisoo = createOpenAICompatibleFactory("gisoo", "https://gisoo.pro/api/v1");
const getGitHubCopilot = createOpenAICompatibleFactory(
  "github-copilot",
  "https://api.githubcopilot.com",
);
const getGmicloud = createOpenAICompatibleFactory("gmicloud", "https://api.gmi-serving.com/v1");
const getHelicone = createOpenAICompatibleFactory("helicone", "https://ai-gateway.helicone.ai/v1");
const getHostingerRouter = createOpenAICompatibleFactory(
  "hostinger-router",
  "https://router.hostinger.com/v1",
);
const getHpcAi = createOpenAICompatibleFactory("hpc-ai", "https://api.hpc-ai.com/inference/v1");
const getHubris = createOpenAICompatibleFactory("hubris", "https://api.hubris.pw/v1");
const getHuggingFace = createOpenAICompatibleFactory(
  "huggingface",
  "https://router.huggingface.co/v1",
);
const getHumain = createOpenAICompatibleFactory("humain", "https://api.node.humainaic.com/v1");
const getHyper = createOpenAICompatibleFactory("hyper", "https://hyper.charm.land/v1");
const getImpossibl = createOpenAICompatibleFactory("impossibl", "https://api.impossibl.com/v1");
const getInception = createOpenAICompatibleFactory("inception", "https://api.inceptionlabs.ai/v1");
const getInceptron = createOpenAICompatibleFactory("inceptron", "https://api.inceptron.io/v1");
const getInco = createOpenAICompatibleFactory("inco", "https://api.inco.ai/v1");
const getInfer = createOpenAICompatibleFactory("infer", "https://infer.flow7.org/v1");
const getInferall = createOpenAICompatibleFactory("inferall", "https://api.inferall.ai/v1");
const getInference = createOpenAICompatibleFactory("inference", "https://api.inference.net/v1");
const getInferenceapis = createOpenAICompatibleFactory(
  "inferenceapis",
  "https://api.inferenceapis.com/v1",
);
const getInferris = createOpenAICompatibleFactory("inferris", "https://api.inferris.ai/v1");
const getInfersia = createOpenAICompatibleFactory("infersia", "https://api.infersia.com/v1");
const getIoNet = createOpenAICompatibleFactory(
  "io-net",
  "https://api.intelligence.io.solutions/api/v1",
);
const getIsoquant = createOpenAICompatibleFactory("isoquant", "https://api.isoquant.ai/v1");
const getIteracompute = createOpenAICompatibleFactory(
  "iteracompute",
  "https://api.iteracompute.com/v1",
);
const getJalapeno = createOpenAICompatibleFactory("jalapeno", "https://api.jalapeno-cloud.ai/v1");
const getJiekou = createOpenAICompatibleFactory("jiekou", "https://api.jiekou.ai/openai");
const getJoingonka = createOpenAICompatibleFactory("joingonka", "https://gate.joingonka.ai/v1");
const getJzstoken = createOpenAICompatibleFactory("jzstoken", "https://jzstoken.com/api/v1");
const getKeln = createOpenAICompatibleFactory("keln", "https://api.keln.ai/v1");
const getKenari = createOpenAICompatibleFactory("kenari", "https://kenari.id/v1");
const getKilo = createOpenAICompatibleFactory("kilo", "https://api.kilo.ai/api/gateway");
const getKimchi = createOpenAICompatibleFactory("kimchi", "https://llm.kimchi.dev/openai/v1");
const getKiosapi = createOpenAICompatibleFactory("kiosapi", "https://kiosapi.com/v1");
const getKitani = createOpenAICompatibleFactory("kitani", "https://api.kitani.ai/v1");
const getKlavo = createOpenAICompatibleFactory("klavo", "https://api.klavo.ru/v1");
const getKosmik = createOpenAICompatibleFactory("kosmik", "https://api.koscompute.com/v1");
const getKunavo = createOpenAICompatibleFactory("kunavo", "https://api.kunavo.com/v1");
const getLiquid = createOpenAICompatibleFactory(
  "liquid",
  "https://router.inference.ai.exchange/v1",
);
const getLiterouter = createOpenAICompatibleFactory("literouter", "https://api.literouter.com/v1");
const getLlmGateway = createOpenAICompatibleFactory("llmgateway", "https://api.llmgateway.io/v1");
const getLlmtr = createOpenAICompatibleFactory("llmtr", "https://llmtr.com/v1");
const getLogits = createOpenAICompatibleFactory("logits", "https://api.logits.com/v1");
const getLongcat = createOpenAICompatibleFactory("longcat", "https://api.longcat.chat/openai");
const getLowrouter = createOpenAICompatibleFactory("lowrouter", "https://api.lowrouter.ai/v1");
const getLucidquery = createOpenAICompatibleFactory("lucidquery", "https://api.lucidquery.com/v1");
const getMallard = createOpenAICompatibleFactory("mallard", "https://api.mallardai.co.uk/v1");
const getMeganova = createOpenAICompatibleFactory("meganova", "https://api.meganova.ai/v1");
const getMelious = createOpenAICompatibleFactory("melious", "https://api.melious.ai/v1");
const getMeragpt = createOpenAICompatibleFactory("meragpt", "https://meragpt.com/v1");
const getMeta = createOpenAICompatibleFactory("meta", "https://api.meta.ai/v1");
const getMixlayer = createOpenAICompatibleFactory("mixlayer", "https://models.mixlayer.ai/v1");
const getMnn = createOpenAICompatibleFactory("mnn", "https://api.mnnai.ru/v1");
const getMoark = createOpenAICompatibleFactory("moark", "https://moark.com/v1");
const getModal = createOpenAICompatibleFactory(
  "modal",
  "https://inference.us-west.modal.direct/v1",
);
const getModelis = createOpenAICompatibleFactory("modelis", "https://modelishub.com/v1");
const getModelScope = createOpenAICompatibleFactory(
  "modelscope",
  "https://api-inference.modelscope.cn/v1",
);
const getMoneo = createOpenAICompatibleFactory("moneo", "https://api.moneo.one/v1");
const getMorse = createOpenAICompatibleFactory("morse", "https://inference.trymorse.ai/v1");
const getMunito = createOpenAICompatibleFactory("munito", "https://api.munito.ai/inference/v1");
const getMunitoEu = createOpenAICompatibleFactory(
  "munito-eu",
  "https://api.eu.munito.ai/inference/v1",
);
const getNaga = createOpenAICompatibleFactory("naga", "https://api.naga.ac/v1");
const getNanoGpt = createOpenAICompatibleFactory("nano-gpt", "https://nano-gpt.com/api/v1");
const getNararouter = createOpenAICompatibleFactory("nararouter", "https://router.bynara.id/v1");
const getNearAI = createOpenAICompatibleFactory("nearai", "https://cloud-api.near.ai/v1");
const getNebius = createOpenAICompatibleFactory("nebius", "https://api.tokenfactory.nebius.com/v1");
const getNeuralwatt = createOpenAICompatibleFactory("neuralwatt", "https://api.neuralwatt.com/v1");
const getNodecode = createOpenAICompatibleFactory("nodecode", "https://api.nodecode.ai/v1");
const getNokeep = createOpenAICompatibleFactory("nokeep", "https://nokeep.ai/v1");
const getNousPortal = createOpenAICompatibleFactory(
  "nous-portal",
  "https://inference-api.nousresearch.com/v1",
);
const getNovita = createOpenAICompatibleFactory("novita", "https://api.novita.ai/openai");
const getNvidia = createOpenAICompatibleFactory("nvidia", "https://integrate.api.nvidia.com/v1");
const getOathbreaker = createOpenAICompatibleFactory("oathbreaker", "https://oathbreaker.ai/v1");
const getObscurifyAi = createOpenAICompatibleFactory("obscurify-ai", "https://obscurify.ai/v1");
const getOfox = createOpenAICompatibleFactory("ofox", "https://api.ofox.ai/v1");
const getOllamaCloud = createOpenAICompatibleFactory("ollama-cloud", "https://ollama.com/v1");
const getOpencodeZen = createOpenAICompatibleFactory(
  "opencode-zen",
  "https://opencode.ai/zen/v1",
  undefined,
  {
    emptyApiKey: "public",
  },
);
const getOpper = createOpenAICompatibleFactory("opper", "https://api.opper.ai/v3/compat");
const getOrcaRouter = createOpenAICompatibleFactory("orcarouter", "https://api.orcarouter.ai/v1");
const getOvhcloud = createOpenAICompatibleFactory(
  "ovhcloud",
  "https://oai.endpoints.kepler.ai.cloud.ovh.net/v1",
);
const getPhala = createOpenAICompatibleFactory("phala", "https://inference.phala.com/v1");
const getPhase = createOpenAICompatibleFactory("phase", "https://router.phase.xyz/v1");
const getPoe = createOpenAICompatibleFactory("poe", "https://api.poe.com/v1");
const getPowerspring = createOpenAICompatibleFactory(
  "powerspring",
  "https://api.powerspring.eu/v1",
);
const getPrime = createOpenAICompatibleFactory("prime", "https://api.pinference.ai/api/v1");
const getProxystacks = createOpenAICompatibleFactory("proxystacks", "https://proxystacks.com/v1");
const getQihangAi = createOpenAICompatibleFactory("qihang-ai", "https://api.qhaigc.net/v1");
const getQiniu = createOpenAICompatibleFactory("qiniu", "https://api.qnaigc.com/v1");
const getQuiver = createOpenAICompatibleFactory("quiver", "https://api.quiver.ai/v1");
const getRayline = createAnthropicFactory("https://api.rayline.ai/v1");
const getRegoloAi = createOpenAICompatibleFactory("regolo-ai", "https://api.regolo.ai/v1");
const getRequesty = createOpenAICompatibleFactory("requesty", "https://router.requesty.ai/v1");
const getRoutingRun = createOpenAICompatibleFactory("routing-run", "https://api.routing.run/v1");
const getRuapi = createOpenAICompatibleFactory("ruapi", "https://www.ruapi.ai/v1");
const getRuncrate = createOpenAICompatibleFactory("runcrate", "https://api.runcrate.ai/v1");
const getSagg = createOpenAICompatibleFactory("sagg", "https://api.privatedeskai.com/v1");
const getSakana = createOpenAICompatibleFactory("sakana", "https://api.sakana.ai/v1");
const getSaladCloud = createOpenAICompatibleFactory("salad-cloud", "https://ai.salad.cloud/v1");
const getSambanova = createOpenAICompatibleFactory("sambanova", "https://api.sambanova.ai/v1");
const getSandbase = createOpenAICompatibleFactory("sandbase", "https://api.sandbase.ai/v1");
const getSarvam = createOpenAICompatibleFactory("sarvam", "https://api.sarvam.ai/v2");
const getSaygm = createOpenAICompatibleFactory("saygm", "https://api.saygm.com/v1");
const getScaleway = createOpenAICompatibleFactory("scaleway", "https://api.scaleway.ai/v1");
const getScxAi = createOpenAICompatibleFactory("scx-ai", "https://api.scx.ai/v1");
const getSeaLion = createOpenAICompatibleFactory("sea-lion", "https://api.sea-lion.ai/v1");
const getSensenovaTokenPlan = createOpenAICompatibleFactory(
  "sensenova-token-plan",
  "https://token.sensenova.ai/v1",
);
const getSokkan = createOpenAICompatibleFactory("sokkan", "https://router.sokkan.ch/v1");
const getSparrowcodes = createOpenAICompatibleFactory(
  "sparrowcodes",
  "https://api.sparrowcodes.com/v1",
);
const getSpeka = createOpenAICompatibleFactory("speka", "https://speka.me/v1");
const getStandardcompute = createOpenAICompatibleFactory(
  "standardcompute",
  "https://api.stdcmpt.com/v1",
);
const getSteadyrouter = createOpenAICompatibleFactory(
  "steadyrouter",
  "https://api.steadyrouter.com/v1",
);
const getSubmodel = createOpenAICompatibleFactory("submodel", "https://llm.submodel.ai/v1");
const getSubq = createOpenAICompatibleFactory("subq", "https://api.subq.ai/v1");
const getSynthetic = createOpenAICompatibleFactory(
  "synthetic",
  "https://api.synthetic.new/openai/v1",
);
const getSynthorai = createOpenAICompatibleFactory("synthorai", "https://synthorai.io/v1");
const getTapix = createOpenAICompatibleFactory("tapix", "https://tapixai.com/v1");
const getTeamorouter = createOpenAICompatibleFactory(
  "teamorouter",
  "https://api.teamorouter.com/v1",
);
const getTeapotRouter = createOpenAICompatibleFactory(
  "teapot-router",
  "https://api.teapotrouter.com/v1",
);
const getTetrate = createOpenAICompatibleFactory("tetrate", "https://api.router.tetrate.ai/v1/");
const getTheGridAi = createOpenAICompatibleFactory("the-grid-ai", "https://api.thegrid.ai/v1");
const getTinfoil = createOpenAICompatibleFactory("tinfoil", "https://inference.tinfoil.sh/v1");
const getToapis = createOpenAICompatibleFactory("toapis", "https://toapis.com/v1");
const getTokengo = createOpenAICompatibleFactory("tokengo", "https://api.tokengo.com/v1");
const getTokenharbor = createOpenAICompatibleFactory("tokenharbor", "https://tokenharbor.ai/v1");
const getTokenify = createOpenAICompatibleFactory("tokenify", "https://api.tokenify.dev/v1");
const getTokenlab = createOpenAICompatibleFactory("tokenlab", "https://api.tokenlab.sh/v1");
const getTokenRouter = createOpenAICompatibleFactory(
  "tokenrouter",
  "https://api.tokenrouter.com/v1",
);
const getTokenwatt = createOpenAICompatibleFactory("tokenwatt", "https://api.tokenwatt.io/v1");
const getTrustedrouter = createOpenAICompatibleFactory(
  "trustedrouter",
  "https://api.trustedrouter.com/v1",
);
const getTrustedtokens = createOpenAICompatibleFactory(
  "trustedtokens",
  "https://api.trustedtokens.eu/v1",
);
const getTyphoon = createOpenAICompatibleFactory("typhoon", "https://api.opentyphoon.ai/v1");
const getUmansAi = createOpenAICompatibleFactory("umans-ai", "https://api.code.umans.ai/v1");
const getUncensuredai = createOpenAICompatibleFactory(
  "uncensuredai",
  "https://uncensuredai.com/v1",
);
const getUnorouter = createOpenAICompatibleFactory("unorouter", "https://api.unorouter.com/v1");
const getUnrestricted = createOpenAICompatibleFactory(
  "unrestricted",
  "https://api.unrestricted.sh/v1",
);
const getUplinkswitch = createOpenAICompatibleFactory(
  "uplinkswitch",
  "https://api.uplinkswitch.com/v1",
);
const getVancine = createOpenAICompatibleFactory("vancine", "https://vancine.com/v1");
const getVenice = createOpenAICompatibleFactory("venice", "https://api.venice.ai/api/v1");
const getVispark = createOpenAICompatibleFactory("vispark", "https://api.lab.vispark.in/v1");
const getVivgrid = createOpenAICompatibleFactory("vivgrid", "https://api.vivgrid.com/v1");
const getVoidAi = createOpenAICompatibleFactory("void-ai", "https://api.voidai.app/v1");
const getVultr = createOpenAICompatibleFactory("vultr", "https://api.vultrinference.com/v1");
const getWaferAI = createOpenAICompatibleFactory("wafer-ai", "https://pass.wafer.ai/v1");
const getWallaby = createOpenAICompatibleFactory("wallaby", "https://api.wallabytoken.com/v1");
const getWally = createOpenAICompatibleFactory("wally", "https://inference.runanywhere.ai/v1");
const getWandb = createOpenAICompatibleFactory("wandb", "https://api.inference.wandb.ai/v1");
const getXiaomi = createOpenAICompatibleFactory("xiaomi", "https://api.xiaomimimo.com/v1");
const getXpersona = createOpenAICompatibleFactory("xpersona", "https://www.xpersona.co/v1");
const getXxapi = createOpenAICompatibleFactory("xxapi", "https://xxapi.ai/v1");
const getZai = createOpenAICompatibleFactory("zai", "https://api.z.ai/api/paas/v4");
const getZenifra = createOpenAICompatibleFactory("zenifra", "https://ai.zenifra.com/v1");
const getZenmux = createOpenAICompatibleFactory("zenmux", "https://zenmux.ai/api/v1");
const getZerogpu = createOpenAICompatibleFactory("zerogpu", "https://api.zerogpu.ai/v1");
const getZylo = createOpenAICompatibleFactory("zylo", "https://api.zyloai.net/v1");

export type ProviderFactory = (
  apiKey: string,
  headers?: Record<string, string>,
) => { languageModel: (modelId: string) => LanguageModel };

export interface ProviderDefinition {
  id: string;
  label: string;
  storageKey: string;
  envKey: string;
  factory: ProviderFactory;
  priority: number;
}

export const PROVIDER_REGISTRY = [
  {
    id: "agent-one",
    label: "AgentOne",
    storageKey: "AGENT_ONE_API_KEY",
    envKey: "AGENT_ONE_API_KEY",
    factory: getAgentOne as ProviderFactory,
    priority: 0,
  },
  {
    id: "302ai",
    label: "302.AI",
    storageKey: "302AI_API_KEY",
    envKey: "AGENT_ONE_302AI_API_KEY",
    factory: get302AI as ProviderFactory,
    priority: 1,
  },
  {
    id: "abacus",
    label: "Abacus",
    storageKey: "ABACUS_API_KEY",
    envKey: "AGENT_ONE_ABACUS_API_KEY",
    factory: getAbacus as ProviderFactory,
    priority: 2,
  },
  {
    id: "abliteratedllm",
    label: "AbliteratedLLM",
    storageKey: "ABLITERATEDLLM_API_KEY",
    envKey: "AGENT_ONE_ABLITERATEDLLM_API_KEY",
    factory: getAbliteratedllm as ProviderFactory,
    priority: 3,
  },
  {
    id: "abliteration-ai",
    label: "Abliteration.ai",
    storageKey: "ABLIT_KEY",
    envKey: "AGENT_ONE_ABLIT_KEY",
    factory: getAbliterationAI as ProviderFactory,
    priority: 4,
  },
  {
    id: "above",
    label: "Above",
    storageKey: "ABOVE_API_KEY",
    envKey: "AGENT_ONE_ABOVE_API_KEY",
    factory: getAbove as ProviderFactory,
    priority: 5,
  },
  {
    id: "adzuki",
    label: "Adzuki AI",
    storageKey: "ADZUKI_API_KEY",
    envKey: "AGENT_ONE_ADZUKI_API_KEY",
    factory: getAdzuki as ProviderFactory,
    priority: 6,
  },
  {
    id: "agentrouter",
    label: "AgentRouter",
    storageKey: "AGENTROUTER_API_KEY",
    envKey: "AGENT_ONE_AGENTROUTER_API_KEY",
    factory: getAgentrouter as ProviderFactory,
    priority: 7,
  },
  {
    id: "agnes",
    label: "Agnes",
    storageKey: "AGNES_API_KEY",
    envKey: "AGENT_ONE_AGNES_API_KEY",
    factory: getAgnes as ProviderFactory,
    priority: 8,
  },
  {
    id: "ai-router",
    label: "AI-ROUTER",
    storageKey: "AI_ROUTER_API_KEY",
    envKey: "AGENT_ONE_AI_ROUTER_API_KEY",
    factory: getAiRouter as ProviderFactory,
    priority: 9,
  },
  {
    id: "aiand",
    label: "ai&",
    storageKey: "AIAND_API_KEY",
    envKey: "AGENT_ONE_AIAND_API_KEY",
    factory: getAiand as ProviderFactory,
    priority: 10,
  },
  {
    id: "aigateway",
    label: "AIgateway",
    storageKey: "AIGATEWAY_API_KEY",
    envKey: "AGENT_ONE_AIGATEWAY_API_KEY",
    factory: getAigateway as ProviderFactory,
    priority: 11,
  },
  {
    id: "aigrow",
    label: "AIGROW",
    storageKey: "AIGROW_API_KEY",
    envKey: "AGENT_ONE_AIGROW_API_KEY",
    factory: getAigrow as ProviderFactory,
    priority: 12,
  },
  {
    id: "aihubmix",
    label: "AIHubMix",
    storageKey: "AIHUBMIX_API_KEY",
    envKey: "AGENT_ONE_AIHUBMIX_API_KEY",
    factory: getAihubmix as ProviderFactory,
    priority: 13,
  },
  {
    id: "aimlapi",
    label: "AI/ML API",
    storageKey: "AIMLAPI_API_KEY",
    envKey: "AGENT_ONE_AIMLAPI_API_KEY",
    factory: getAimlapi as ProviderFactory,
    priority: 14,
  },
  {
    id: "ainetcafe",
    label: "ainetcafe",
    storageKey: "AINETCAFE_API_KEY",
    envKey: "AGENT_ONE_AINETCAFE_API_KEY",
    factory: getAinetcafe as ProviderFactory,
    priority: 15,
  },
  {
    id: "aion",
    label: "Aion",
    storageKey: "AION_API_KEY",
    envKey: "AGENT_ONE_AION_API_KEY",
    factory: getAion as ProviderFactory,
    priority: 16,
  },
  {
    id: "aipg",
    label: "AI Power Grid",
    storageKey: "AIPG_API_KEY",
    envKey: "AGENT_ONE_AIPG_API_KEY",
    factory: getAipg as ProviderFactory,
    priority: 17,
  },
  {
    id: "aki-io",
    label: "AKI.IO",
    storageKey: "AKI_IO_API_KEY",
    envKey: "AGENT_ONE_AKI_IO_API_KEY",
    factory: getAkiIo as ProviderFactory,
    priority: 18,
  },
  {
    id: "alibaba-cn",
    label: "Alibaba (China)",
    storageKey: "DASHSCOPE_API_KEY",
    envKey: "AGENT_ONE_DASHSCOPE_API_KEY",
    factory: getAlibabaCn as ProviderFactory,
    priority: 19,
  },
  {
    id: "alibaba-coding-plan",
    label: "Alibaba Coding Plan",
    storageKey: "ALIBABA_CODING_PLAN_API_KEY",
    envKey: "AGENT_ONE_ALIBABA_CODING_PLAN_API_KEY",
    factory: getAlibabaCodingPlan as ProviderFactory,
    priority: 20,
  },
  {
    id: "alibaba-coding-plan-cn",
    label: "Alibaba Coding Plan (China)",
    storageKey: "ALIBABA_CODING_PLAN_CN_API_KEY",
    envKey: "AGENT_ONE_ALIBABA_CODING_PLAN_CN_API_KEY",
    factory: getAlibabaCodingPlanCn as ProviderFactory,
    priority: 21,
  },
  {
    id: "ambient",
    label: "Ambient",
    storageKey: "AMBIENT_API_KEY",
    envKey: "AGENT_ONE_AMBIENT_API_KEY",
    factory: getAmbient as ProviderFactory,
    priority: 22,
  },
  {
    id: "anonrouter",
    label: "AnonRouter",
    storageKey: "ANONROUTER_API_KEY",
    envKey: "AGENT_ONE_ANONROUTER_API_KEY",
    factory: getAnonrouter as ProviderFactory,
    priority: 23,
  },
  {
    id: "ant-ling",
    label: "Ant Ling",
    storageKey: "ANT_LING_API_KEY",
    envKey: "AGENT_ONE_ANT_LING_API_KEY",
    factory: getAntLing as ProviderFactory,
    priority: 24,
  },
  {
    id: "anthropic",
    label: "Anthropic",
    storageKey: "ANTHROPIC_API_KEY",
    envKey: "AGENT_ONE_ANTHROPIC_API_KEY",
    factory: getAnthropic as ProviderFactory,
    priority: 25,
  },
  {
    id: "anyapi",
    label: "AnyAPI",
    storageKey: "ANYAPI_API_KEY",
    envKey: "AGENT_ONE_ANYAPI_API_KEY",
    factory: getAnyapi as ProviderFactory,
    priority: 26,
  },
  {
    id: "api-airforce",
    label: "Api.Airforce",
    storageKey: "API_AIRFORCE_API_KEY",
    envKey: "AGENT_ONE_API_AIRFORCE_API_KEY",
    factory: getApiAirforce as ProviderFactory,
    priority: 27,
  },
  {
    id: "apiko",
    label: "APIKO",
    storageKey: "APIKO_API_KEY",
    envKey: "AGENT_ONE_APIKO_API_KEY",
    factory: getApiko as ProviderFactory,
    priority: 28,
  },
  {
    id: "auriko",
    label: "Auriko",
    storageKey: "AURIKO_API_KEY",
    envKey: "AGENT_ONE_AURIKO_API_KEY",
    factory: getAuriko as ProviderFactory,
    priority: 29,
  },
  {
    id: "avian",
    label: "avian",
    storageKey: "AVIAN_API_KEY",
    envKey: "AGENT_ONE_AVIAN_API_KEY",
    factory: getAvian as ProviderFactory,
    priority: 30,
  },
  {
    id: "baseten",
    label: "Baseten",
    storageKey: "BASETEN_API_KEY",
    envKey: "AGENT_ONE_BASETEN_API_KEY",
    factory: getBaseten as ProviderFactory,
    priority: 31,
  },
  {
    id: "bazaarlink",
    label: "BazaarLink",
    storageKey: "BAZAARLINK_API_KEY",
    envKey: "AGENT_ONE_BAZAARLINK_API_KEY",
    factory: getBazaarlink as ProviderFactory,
    priority: 32,
  },
  {
    id: "bee",
    label: "Bee by HEOSSI",
    storageKey: "BEE_API_KEY",
    envKey: "AGENT_ONE_BEE_API_KEY",
    factory: getBee as ProviderFactory,
    priority: 33,
  },
  {
    id: "berget",
    label: "Berget.AI",
    storageKey: "BERGET_API_KEY",
    envKey: "AGENT_ONE_BERGET_API_KEY",
    factory: getBerget as ProviderFactory,
    priority: 34,
  },
  {
    id: "bigmodel",
    label: "BigModel",
    storageKey: "ZHIPU_API_KEY",
    envKey: "AGENT_ONE_ZHIPU_API_KEY",
    factory: getBigmodel as ProviderFactory,
    priority: 35,
  },
  {
    id: "bothub",
    label: "BotHub",
    storageKey: "BOTHUB_API_KEY",
    envKey: "AGENT_ONE_BOTHUB_API_KEY",
    factory: getBothub as ProviderFactory,
    priority: 36,
  },
  {
    id: "boundless",
    label: "Boundless",
    storageKey: "BOUNDLESS_API_KEY",
    envKey: "AGENT_ONE_BOUNDLESS_API_KEY",
    factory: getBoundless as ProviderFactory,
    priority: 37,
  },
  {
    id: "bumo",
    label: "Bumo Router",
    storageKey: "BUMO_API_KEY",
    envKey: "AGENT_ONE_BUMO_API_KEY",
    factory: getBumo as ProviderFactory,
    priority: 38,
  },
  {
    id: "cerebras",
    label: "Cerebras",
    storageKey: "CEREBRAS_API_KEY",
    envKey: "AGENT_ONE_CEREBRAS_API_KEY",
    factory: getCerebras as ProviderFactory,
    priority: 39,
  },
  {
    id: "cheapaimodel",
    label: "cheapaimodel",
    storageKey: "CHEAPAIMODEL_API_KEY",
    envKey: "AGENT_ONE_CHEAPAIMODEL_API_KEY",
    factory: getCheapaimodel as ProviderFactory,
    priority: 40,
  },
  {
    id: "cheapest-token",
    label: "CheapestToken",
    storageKey: "CHEAPEST_TOKEN_API_KEY",
    envKey: "AGENT_ONE_CHEAPEST_TOKEN_API_KEY",
    factory: getCheapestToken as ProviderFactory,
    priority: 41,
  },
  {
    id: "cheapllm",
    label: "cheapllm.shop",
    storageKey: "CHEAPLLM_API_KEY",
    envKey: "AGENT_ONE_CHEAPLLM_API_KEY",
    factory: getCheapllm as ProviderFactory,
    priority: 42,
  },
  {
    id: "chutes",
    label: "Chutes",
    storageKey: "CHUTES_API_KEY",
    envKey: "AGENT_ONE_CHUTES_API_KEY",
    factory: getChutes as ProviderFactory,
    priority: 43,
  },
  {
    id: "cline",
    label: "Cline",
    storageKey: "CLINE_API_KEY",
    envKey: "AGENT_ONE_CLINE_API_KEY",
    factory: getCline as ProviderFactory,
    priority: 44,
  },
  {
    id: "cloudcode",
    label: "CloudCode.ONE",
    storageKey: "CLOUDCODE_API_KEY",
    envKey: "AGENT_ONE_CLOUDCODE_API_KEY",
    factory: getCloudcode as ProviderFactory,
    priority: 45,
  },
  {
    id: "cloudferro-sherlock",
    label: "CloudFerro Sherlock",
    storageKey: "CLOUDFERRO_SHERLOCK_API_KEY",
    envKey: "AGENT_ONE_CLOUDFERRO_SHERLOCK_API_KEY",
    factory: getCloudferroSherlock as ProviderFactory,
    priority: 46,
  },
  {
    id: "cohere",
    label: "Cohere",
    storageKey: "COHERE_API_KEY",
    envKey: "AGENT_ONE_COHERE_API_KEY",
    factory: getCohere as ProviderFactory,
    priority: 47,
  },
  {
    id: "commandcode",
    label: "CommandCode",
    storageKey: "CMD_API_KEY",
    envKey: "AGENT_ONE_CMD_API_KEY",
    factory: getCommandcode as ProviderFactory,
    priority: 48,
  },
  {
    id: "concentrate",
    label: "Concentrate",
    storageKey: "CONCENTRATE_API_KEY",
    envKey: "AGENT_ONE_CONCENTRATE_API_KEY",
    factory: getConcentrate as ProviderFactory,
    priority: 49,
  },
  {
    id: "confidential-ai",
    label: "Confidential AI",
    storageKey: "CONFIDENTIAL_API_KEY",
    envKey: "AGENT_ONE_CONFIDENTIAL_API_KEY",
    factory: getConfidentialAi as ProviderFactory,
    priority: 50,
  },
  {
    id: "coralbricks",
    label: "CoralBricks",
    storageKey: "CORAL_API_KEY",
    envKey: "AGENT_ONE_CORAL_API_KEY",
    factory: getCoralbricks as ProviderFactory,
    priority: 51,
  },
  {
    id: "cortecs",
    label: "Cortecs",
    storageKey: "CORTECS_API_KEY",
    envKey: "AGENT_ONE_CORTECS_API_KEY",
    factory: getCortecs as ProviderFactory,
    priority: 52,
  },
  {
    id: "crossmodel",
    label: "CrossModel",
    storageKey: "CROSSMODEL_API_KEY",
    envKey: "AGENT_ONE_CROSSMODEL_API_KEY",
    factory: getCrossmodel as ProviderFactory,
    priority: 53,
  },
  {
    id: "daoxe",
    label: "DaoXE",
    storageKey: "DAOXE_API_KEY",
    envKey: "AGENT_ONE_DAOXE_API_KEY",
    factory: getDaoxe as ProviderFactory,
    priority: 54,
  },
  {
    id: "deepinfra",
    label: "DeepInfra",
    storageKey: "DEEPINFRA_API_KEY",
    envKey: "AGENT_ONE_DEEPINFRA_API_KEY",
    factory: getDeepInfra as ProviderFactory,
    priority: 55,
  },
  {
    id: "deepseek",
    label: "DeepSeek",
    storageKey: "DEEPSEEK_API_KEY",
    envKey: "AGENT_ONE_DEEPSEEK_API_KEY",
    factory: getDeepSeek as ProviderFactory,
    priority: 56,
  },
  {
    id: "digitalocean",
    label: "DigitalOcean",
    storageKey: "DIGITALOCEAN_ACCESS_TOKEN",
    envKey: "AGENT_ONE_DIGITALOCEAN_ACCESS_TOKEN",
    factory: getDigitalocean as ProviderFactory,
    priority: 57,
  },
  {
    id: "dinference",
    label: "DInference",
    storageKey: "DINFERENCE_API_KEY",
    envKey: "AGENT_ONE_DINFERENCE_API_KEY",
    factory: getDinference as ProviderFactory,
    priority: 58,
  },
  {
    id: "dothoosh",
    label: "DotHoosh",
    storageKey: "DOTHOOSH_API_KEY",
    envKey: "AGENT_ONE_DOTHOOSH_API_KEY",
    factory: getDothoosh as ProviderFactory,
    priority: 59,
  },
  {
    id: "doubleword",
    label: "Doubleword",
    storageKey: "DOUBLEWORD_API_KEY",
    envKey: "AGENT_ONE_DOUBLEWORD_API_KEY",
    factory: getDoubleword as ProviderFactory,
    priority: 60,
  },
  {
    id: "echo",
    label: "Echo",
    storageKey: "ECHO_API_KEY",
    envKey: "AGENT_ONE_ECHO_API_KEY",
    factory: getEcho as ProviderFactory,
    priority: 61,
  },
  {
    id: "edenai",
    label: "Eden AI",
    storageKey: "EDENAI_API_KEY",
    envKey: "AGENT_ONE_EDENAI_API_KEY",
    factory: getEdenai as ProviderFactory,
    priority: 62,
  },
  {
    id: "electronhub",
    label: "ElectronHub",
    storageKey: "ELECTRONHUB_API_KEY",
    envKey: "AGENT_ONE_ELECTRONHUB_API_KEY",
    factory: getElectronhub as ProviderFactory,
    priority: 63,
  },
  {
    id: "empiriolabs",
    label: "EmpirioLabs AI",
    storageKey: "EMPIRIOLABS_API_KEY",
    envKey: "AGENT_ONE_EMPIRIOLABS_API_KEY",
    factory: getEmpiriolabs as ProviderFactory,
    priority: 64,
  },
  {
    id: "engy",
    label: "Engy",
    storageKey: "ENGY_API_KEY",
    envKey: "AGENT_ONE_ENGY_API_KEY",
    factory: getEngy as ProviderFactory,
    priority: 65,
  },
  {
    id: "entrim",
    label: "Entrim",
    storageKey: "ENTRIM_API_KEY",
    envKey: "AGENT_ONE_ENTRIM_API_KEY",
    factory: getEntrim as ProviderFactory,
    priority: 66,
  },
  {
    id: "ezkielyna",
    label: "Ezkielyna",
    storageKey: "EZKIELYNA_API_KEY",
    envKey: "AGENT_ONE_EZKIELYNA_API_KEY",
    factory: getEzkielyna as ProviderFactory,
    priority: 67,
  },
  {
    id: "fastino",
    label: "Fastino",
    storageKey: "FASTINO_API_KEY",
    envKey: "AGENT_ONE_FASTINO_API_KEY",
    factory: getFastino as ProviderFactory,
    priority: 68,
  },
  {
    id: "fastrouter",
    label: "FastRouter",
    storageKey: "FASTROUTER_API_KEY",
    envKey: "AGENT_ONE_FASTROUTER_API_KEY",
    factory: getFastRouter as ProviderFactory,
    priority: 69,
  },
  {
    id: "fireworks-ai",
    label: "Fireworks AI",
    storageKey: "FIREWORKS_API_KEY",
    envKey: "AGENT_ONE_FIREWORKS_API_KEY",
    factory: getFireworks as ProviderFactory,
    priority: 70,
  },
  {
    id: "fortytwo",
    label: "Fortytwo",
    storageKey: "FORTYTWO_API_KEY",
    envKey: "AGENT_ONE_FORTYTWO_API_KEY",
    factory: getFortytwo as ProviderFactory,
    priority: 71,
  },
  {
    id: "freemodel",
    label: "FreeModel",
    storageKey: "FREEMODEL_API_KEY",
    envKey: "AGENT_ONE_FREEMODEL_API_KEY",
    factory: getFreemodel as ProviderFactory,
    priority: 72,
  },
  {
    id: "friendli",
    label: "Friendli",
    storageKey: "FRIENDLI_TOKEN",
    envKey: "AGENT_ONE_FRIENDLI_TOKEN",
    factory: getFriendli as ProviderFactory,
    priority: 73,
  },
  {
    id: "gisoo",
    label: "Gisoo",
    storageKey: "GISOO_API_KEY",
    envKey: "AGENT_ONE_GISOO_API_KEY",
    factory: getGisoo as ProviderFactory,
    priority: 74,
  },
  {
    id: "github-copilot",
    label: "GitHub Copilot",
    storageKey: "GITHUB_TOKEN",
    envKey: "AGENT_ONE_GITHUB_TOKEN",
    factory: getGitHubCopilot as ProviderFactory,
    priority: 75,
  },
  {
    id: "gmicloud",
    label: "GMI Cloud",
    storageKey: "GMICLOUD_API_KEY",
    envKey: "AGENT_ONE_GMICLOUD_API_KEY",
    factory: getGmicloud as ProviderFactory,
    priority: 76,
  },
  {
    id: "google",
    label: "Google Generative AI",
    storageKey: "GOOGLE_GENERATIVE_AI_API_KEY",
    envKey: "AGENT_ONE_GOOGLE_GENERATIVE_AI_API_KEY",
    factory: getGoogle as ProviderFactory,
    priority: 77,
  },
  {
    id: "groq",
    label: "Groq",
    storageKey: "GROQ_API_KEY",
    envKey: "AGENT_ONE_GROQ_API_KEY",
    factory: getGroq as ProviderFactory,
    priority: 78,
  },
  {
    id: "helicone",
    label: "Helicone",
    storageKey: "HELICONE_API_KEY",
    envKey: "AGENT_ONE_HELICONE_API_KEY",
    factory: getHelicone as ProviderFactory,
    priority: 79,
  },
  {
    id: "hostinger-router",
    label: "Hostinger Router",
    storageKey: "HOSTINGER_ROUTER_API_KEY",
    envKey: "AGENT_ONE_HOSTINGER_ROUTER_API_KEY",
    factory: getHostingerRouter as ProviderFactory,
    priority: 80,
  },
  {
    id: "hpc-ai",
    label: "HPC-AI",
    storageKey: "HPC_AI_API_KEY",
    envKey: "AGENT_ONE_HPC_AI_API_KEY",
    factory: getHpcAi as ProviderFactory,
    priority: 81,
  },
  {
    id: "hubris",
    label: "Hubris",
    storageKey: "HUBRIS_API_KEY",
    envKey: "AGENT_ONE_HUBRIS_API_KEY",
    factory: getHubris as ProviderFactory,
    priority: 82,
  },
  {
    id: "huggingface",
    label: "Hugging Face",
    storageKey: "HF_TOKEN",
    envKey: "AGENT_ONE_HF_TOKEN",
    factory: getHuggingFace as ProviderFactory,
    priority: 83,
  },
  {
    id: "humain",
    label: "HUMAIN",
    storageKey: "HUMAIN_API_KEY",
    envKey: "AGENT_ONE_HUMAIN_API_KEY",
    factory: getHumain as ProviderFactory,
    priority: 84,
  },
  {
    id: "hyper",
    label: "Hyper by Charm",
    storageKey: "HYPER_API_KEY",
    envKey: "AGENT_ONE_HYPER_API_KEY",
    factory: getHyper as ProviderFactory,
    priority: 85,
  },
  {
    id: "impossibl",
    label: "Impossibl",
    storageKey: "IMPOSSIBL_API_KEY",
    envKey: "AGENT_ONE_IMPOSSIBL_API_KEY",
    factory: getImpossibl as ProviderFactory,
    priority: 86,
  },
  {
    id: "inception",
    label: "Inception",
    storageKey: "INCEPTION_API_KEY",
    envKey: "AGENT_ONE_INCEPTION_API_KEY",
    factory: getInception as ProviderFactory,
    priority: 87,
  },
  {
    id: "inceptron",
    label: "Inceptron",
    storageKey: "INCEPTRON_API_KEY",
    envKey: "AGENT_ONE_INCEPTRON_API_KEY",
    factory: getInceptron as ProviderFactory,
    priority: 88,
  },
  {
    id: "inco",
    label: "Inco",
    storageKey: "INCO_API_KEY",
    envKey: "AGENT_ONE_INCO_API_KEY",
    factory: getInco as ProviderFactory,
    priority: 89,
  },
  {
    id: "infer",
    label: "Infer by Flow7",
    storageKey: "INFER_API_KEY",
    envKey: "AGENT_ONE_INFER_API_KEY",
    factory: getInfer as ProviderFactory,
    priority: 90,
  },
  {
    id: "inferall",
    label: "InferAll",
    storageKey: "INFERALL_API_KEY",
    envKey: "AGENT_ONE_INFERALL_API_KEY",
    factory: getInferall as ProviderFactory,
    priority: 91,
  },
  {
    id: "inference",
    label: "Inference.net",
    storageKey: "INFERENCE_API_KEY",
    envKey: "AGENT_ONE_INFERENCE_API_KEY",
    factory: getInference as ProviderFactory,
    priority: 92,
  },
  {
    id: "inferenceapis",
    label: "Inference APIs",
    storageKey: "INFERENCEAPIS_API_KEY",
    envKey: "AGENT_ONE_INFERENCEAPIS_API_KEY",
    factory: getInferenceapis as ProviderFactory,
    priority: 93,
  },
  {
    id: "inferris",
    label: "Inferris",
    storageKey: "INFERRIS_API_KEY",
    envKey: "AGENT_ONE_INFERRIS_API_KEY",
    factory: getInferris as ProviderFactory,
    priority: 94,
  },
  {
    id: "infersia",
    label: "Infersia",
    storageKey: "INFERSIA_API_KEY",
    envKey: "AGENT_ONE_INFERSIA_API_KEY",
    factory: getInfersia as ProviderFactory,
    priority: 95,
  },
  {
    id: "io-net",
    label: "IO.NET",
    storageKey: "IOINTELLIGENCE_API_KEY",
    envKey: "AGENT_ONE_IOINTELLIGENCE_API_KEY",
    factory: getIoNet as ProviderFactory,
    priority: 96,
  },
  {
    id: "isoquant",
    label: "Isoquant",
    storageKey: "ISOQUANT_API_KEY",
    envKey: "AGENT_ONE_ISOQUANT_API_KEY",
    factory: getIsoquant as ProviderFactory,
    priority: 97,
  },
  {
    id: "iteracompute",
    label: "IteraCompute",
    storageKey: "ITERACOMPUTE_API_KEY",
    envKey: "AGENT_ONE_ITERACOMPUTE_API_KEY",
    factory: getIteracompute as ProviderFactory,
    priority: 98,
  },
  {
    id: "jalapeno",
    label: "Jalapeno Cloud",
    storageKey: "JALAPENO_API_KEY",
    envKey: "AGENT_ONE_JALAPENO_API_KEY",
    factory: getJalapeno as ProviderFactory,
    priority: 99,
  },
  {
    id: "jiekou",
    label: "Jiekou.AI",
    storageKey: "JIEKOU_API_KEY",
    envKey: "AGENT_ONE_JIEKOU_API_KEY",
    factory: getJiekou as ProviderFactory,
    priority: 100,
  },
  {
    id: "joingonka",
    label: "JoinGonka",
    storageKey: "JOINGONKA_API_KEY",
    envKey: "AGENT_ONE_JOINGONKA_API_KEY",
    factory: getJoingonka as ProviderFactory,
    priority: 101,
  },
  {
    id: "jzstoken",
    label: "JZSTOKEN",
    storageKey: "JZSTOKEN_API_KEY",
    envKey: "AGENT_ONE_JZSTOKEN_API_KEY",
    factory: getJzstoken as ProviderFactory,
    priority: 102,
  },
  {
    id: "keln",
    label: "Keln",
    storageKey: "KELN_API_KEY",
    envKey: "AGENT_ONE_KELN_API_KEY",
    factory: getKeln as ProviderFactory,
    priority: 103,
  },
  {
    id: "kenari",
    label: "Kenari",
    storageKey: "KENARI_API_KEY",
    envKey: "AGENT_ONE_KENARI_API_KEY",
    factory: getKenari as ProviderFactory,
    priority: 104,
  },
  {
    id: "kilo",
    label: "Kilo Gateway",
    storageKey: "KILO_API_KEY",
    envKey: "AGENT_ONE_KILO_API_KEY",
    factory: getKilo as ProviderFactory,
    priority: 105,
  },
  {
    id: "kimchi",
    label: "Kimchi Inference",
    storageKey: "KIMCHI_API_KEY",
    envKey: "AGENT_ONE_KIMCHI_API_KEY",
    factory: getKimchi as ProviderFactory,
    priority: 106,
  },
  {
    id: "kiosapi",
    label: "KiosAPI",
    storageKey: "KIOSAPI_API_KEY",
    envKey: "AGENT_ONE_KIOSAPI_API_KEY",
    factory: getKiosapi as ProviderFactory,
    priority: 107,
  },
  {
    id: "kitani",
    label: "Kitani",
    storageKey: "KITANI_API_KEY",
    envKey: "AGENT_ONE_KITANI_API_KEY",
    factory: getKitani as ProviderFactory,
    priority: 108,
  },
  {
    id: "klavo",
    label: "Klavo AI",
    storageKey: "KLAVO_API_KEY",
    envKey: "AGENT_ONE_KLAVO_API_KEY",
    factory: getKlavo as ProviderFactory,
    priority: 109,
  },
  {
    id: "kosmik",
    label: "Kosmik Compute",
    storageKey: "KOSMIK_API_KEY",
    envKey: "AGENT_ONE_KOSMIK_API_KEY",
    factory: getKosmik as ProviderFactory,
    priority: 110,
  },
  {
    id: "kunavo",
    label: "Kunavo",
    storageKey: "KUNAVO_API_KEY",
    envKey: "AGENT_ONE_KUNAVO_API_KEY",
    factory: getKunavo as ProviderFactory,
    priority: 111,
  },
  {
    id: "liquid",
    label: "Architect Inference",
    storageKey: "LIQUID_API_KEY",
    envKey: "AGENT_ONE_LIQUID_API_KEY",
    factory: getLiquid as ProviderFactory,
    priority: 112,
  },
  {
    id: "literouter",
    label: "LiteRouter",
    storageKey: "LITEROUTER_API_KEY",
    envKey: "AGENT_ONE_LITEROUTER_API_KEY",
    factory: getLiterouter as ProviderFactory,
    priority: 113,
  },
  {
    id: "llmgateway",
    label: "LLM Gateway",
    storageKey: "LLMGATEWAY_API_KEY",
    envKey: "AGENT_ONE_LLMGATEWAY_API_KEY",
    factory: getLlmGateway as ProviderFactory,
    priority: 114,
  },
  {
    id: "llmtr",
    label: "LLMTR",
    storageKey: "LLMTR_API_KEY",
    envKey: "AGENT_ONE_LLMTR_API_KEY",
    factory: getLlmtr as ProviderFactory,
    priority: 115,
  },
  {
    id: "logits",
    label: "Logits",
    storageKey: "LOGITS_API_KEY",
    envKey: "AGENT_ONE_LOGITS_API_KEY",
    factory: getLogits as ProviderFactory,
    priority: 116,
  },
  {
    id: "longcat",
    label: "LongCat",
    storageKey: "LONGCAT_API_KEY",
    envKey: "AGENT_ONE_LONGCAT_API_KEY",
    factory: getLongcat as ProviderFactory,
    priority: 117,
  },
  {
    id: "lowrouter",
    label: "LowRouter",
    storageKey: "LOWROUTER_API_KEY",
    envKey: "AGENT_ONE_LOWROUTER_API_KEY",
    factory: getLowrouter as ProviderFactory,
    priority: 118,
  },
  {
    id: "lucidquery",
    label: "LucidQuery",
    storageKey: "LUCIDQUERY_API_KEY",
    envKey: "AGENT_ONE_LUCIDQUERY_API_KEY",
    factory: getLucidquery as ProviderFactory,
    priority: 119,
  },
  {
    id: "mallard",
    label: "Mallard AI",
    storageKey: "MALLARD_API_KEY",
    envKey: "AGENT_ONE_MALLARD_API_KEY",
    factory: getMallard as ProviderFactory,
    priority: 120,
  },
  {
    id: "meganova",
    label: "MegaNova",
    storageKey: "MEGANOVA_API_KEY",
    envKey: "AGENT_ONE_MEGANOVA_API_KEY",
    factory: getMeganova as ProviderFactory,
    priority: 121,
  },
  {
    id: "melious",
    label: "Melious",
    storageKey: "MELIOUS_API_KEY",
    envKey: "AGENT_ONE_MELIOUS_API_KEY",
    factory: getMelious as ProviderFactory,
    priority: 122,
  },
  {
    id: "meragpt",
    label: "meraGPT",
    storageKey: "MERAGPT_API_KEY",
    envKey: "AGENT_ONE_MERAGPT_API_KEY",
    factory: getMeragpt as ProviderFactory,
    priority: 123,
  },
  {
    id: "meta",
    label: "Meta",
    storageKey: "MUSE_API_KEY",
    envKey: "AGENT_ONE_MUSE_API_KEY",
    factory: getMeta as ProviderFactory,
    priority: 124,
  },
  {
    id: "mistral",
    label: "Mistral",
    storageKey: "MISTRAL_API_KEY",
    envKey: "AGENT_ONE_MISTRAL_API_KEY",
    factory: getMistral as ProviderFactory,
    priority: 125,
  },
  {
    id: "mixlayer",
    label: "Mixlayer",
    storageKey: "MIXLAYER_API_KEY",
    envKey: "AGENT_ONE_MIXLAYER_API_KEY",
    factory: getMixlayer as ProviderFactory,
    priority: 126,
  },
  {
    id: "mnn",
    label: "MNN",
    storageKey: "MNN_API_KEY",
    envKey: "AGENT_ONE_MNN_API_KEY",
    factory: getMnn as ProviderFactory,
    priority: 127,
  },
  {
    id: "moark",
    label: "Moark",
    storageKey: "MOARK_API_KEY",
    envKey: "AGENT_ONE_MOARK_API_KEY",
    factory: getMoark as ProviderFactory,
    priority: 128,
  },
  {
    id: "modal",
    label: "Modal",
    storageKey: "MODAL_PROXY_TOKEN",
    envKey: "AGENT_ONE_MODAL_PROXY_TOKEN",
    factory: getModal as ProviderFactory,
    priority: 129,
  },
  {
    id: "modelis",
    label: "Modelis",
    storageKey: "MODELIS_API_KEY",
    envKey: "AGENT_ONE_MODELIS_API_KEY",
    factory: getModelis as ProviderFactory,
    priority: 130,
  },
  {
    id: "modelscope",
    label: "ModelScope",
    storageKey: "MODELSCOPE_API_KEY",
    envKey: "AGENT_ONE_MODELSCOPE_API_KEY",
    factory: getModelScope as ProviderFactory,
    priority: 131,
  },
  {
    id: "moneo",
    label: "Moneo",
    storageKey: "MONEO_API_KEY",
    envKey: "AGENT_ONE_MONEO_API_KEY",
    factory: getMoneo as ProviderFactory,
    priority: 132,
  },
  {
    id: "morse",
    label: "Morse",
    storageKey: "MORSE_API_KEY",
    envKey: "AGENT_ONE_MORSE_API_KEY",
    factory: getMorse as ProviderFactory,
    priority: 133,
  },
  {
    id: "munito",
    label: "Munito AI",
    storageKey: "MUNITO_API_KEY",
    envKey: "AGENT_ONE_MUNITO_API_KEY",
    factory: getMunito as ProviderFactory,
    priority: 134,
  },
  {
    id: "munito-eu",
    label: "Munito AI (EU)",
    storageKey: "MUNITO_EU_API_KEY",
    envKey: "AGENT_ONE_MUNITO_EU_API_KEY",
    factory: getMunitoEu as ProviderFactory,
    priority: 135,
  },
  {
    id: "naga",
    label: "Naga",
    storageKey: "NAGA_API_KEY",
    envKey: "AGENT_ONE_NAGA_API_KEY",
    factory: getNaga as ProviderFactory,
    priority: 136,
  },
  {
    id: "nano-gpt",
    label: "NanoGPT",
    storageKey: "NANO_GPT_API_KEY",
    envKey: "AGENT_ONE_NANO_GPT_API_KEY",
    factory: getNanoGpt as ProviderFactory,
    priority: 137,
  },
  {
    id: "nararouter",
    label: "NaraRouter",
    storageKey: "NARAROUTER_API_KEY",
    envKey: "AGENT_ONE_NARAROUTER_API_KEY",
    factory: getNararouter as ProviderFactory,
    priority: 138,
  },
  {
    id: "nearai",
    label: "NEAR AI Cloud",
    storageKey: "NEARAI_API_KEY",
    envKey: "AGENT_ONE_NEARAI_API_KEY",
    factory: getNearAI as ProviderFactory,
    priority: 139,
  },
  {
    id: "nebius",
    label: "Nebius Token Factory",
    storageKey: "NEBIUS_API_KEY",
    envKey: "AGENT_ONE_NEBIUS_API_KEY",
    factory: getNebius as ProviderFactory,
    priority: 140,
  },
  {
    id: "neuralwatt",
    label: "Neuralwatt",
    storageKey: "NEURALWATT_API_KEY",
    envKey: "AGENT_ONE_NEURALWATT_API_KEY",
    factory: getNeuralwatt as ProviderFactory,
    priority: 141,
  },
  {
    id: "nodecode",
    label: "Nodecode",
    storageKey: "NODECODE_API_KEY",
    envKey: "AGENT_ONE_NODECODE_API_KEY",
    factory: getNodecode as ProviderFactory,
    priority: 142,
  },
  {
    id: "nokeep",
    label: "nokeep",
    storageKey: "NOKEEP_API_KEY",
    envKey: "AGENT_ONE_NOKEEP_API_KEY",
    factory: getNokeep as ProviderFactory,
    priority: 143,
  },
  {
    id: "nous-portal",
    label: "Nous Portal",
    storageKey: "NOUS_PORTAL_API_KEY",
    envKey: "AGENT_ONE_NOUS_PORTAL_API_KEY",
    factory: getNousPortal as ProviderFactory,
    priority: 144,
  },
  {
    id: "novita",
    label: "Novita",
    storageKey: "NOVITA_API_KEY",
    envKey: "AGENT_ONE_NOVITA_API_KEY",
    factory: getNovita as ProviderFactory,
    priority: 145,
  },
  {
    id: "nvidia",
    label: "Nvidia",
    storageKey: "NVIDIA_API_KEY",
    envKey: "AGENT_ONE_NVIDIA_API_KEY",
    factory: getNvidia as ProviderFactory,
    priority: 146,
  },
  {
    id: "oathbreaker",
    label: "Oathbreaker AI",
    storageKey: "OATHBREAKER_API_KEY",
    envKey: "AGENT_ONE_OATHBREAKER_API_KEY",
    factory: getOathbreaker as ProviderFactory,
    priority: 147,
  },
  {
    id: "obscurify-ai",
    label: "Obscurify.ai",
    storageKey: "OBSCURIFY_API_KEY",
    envKey: "AGENT_ONE_OBSCURIFY_API_KEY",
    factory: getObscurifyAi as ProviderFactory,
    priority: 148,
  },
  {
    id: "ofox",
    label: "Ofox",
    storageKey: "OFOX_API_KEY",
    envKey: "AGENT_ONE_OFOX_API_KEY",
    factory: getOfox as ProviderFactory,
    priority: 149,
  },
  {
    id: "ollama-cloud",
    label: "Ollama Cloud",
    storageKey: "OLLAMA_CLOUD_API_KEY",
    envKey: "AGENT_ONE_OLLAMA_CLOUD_API_KEY",
    factory: getOllamaCloud as ProviderFactory,
    priority: 150,
  },
  {
    id: "openai",
    label: "OpenAI",
    storageKey: "OPENAI_API_KEY",
    envKey: "AGENT_ONE_OPENAI_API_KEY",
    factory: getOpenAI as ProviderFactory,
    priority: 151,
  },
  {
    id: "opencode-zen",
    label: "OpenCode Zen",
    storageKey: "OPENCODE_ZEN_API_KEY",
    envKey: "AGENT_ONE_OPENCODE_ZEN_API_KEY",
    factory: getOpencodeZen as ProviderFactory,
    priority: 152,
  },
  {
    id: "openrouter",
    label: "OpenRouter",
    storageKey: "OPENROUTER_API_KEY",
    envKey: "AGENT_ONE_OPENROUTER_API_KEY",
    factory: getOpenRouter as ProviderFactory,
    priority: 153,
  },
  {
    id: "opper",
    label: "Opper",
    storageKey: "OPPER_API_KEY",
    envKey: "AGENT_ONE_OPPER_API_KEY",
    factory: getOpper as ProviderFactory,
    priority: 154,
  },
  {
    id: "orcarouter",
    label: "OrcaRouter",
    storageKey: "ORCAROUTER_API_KEY",
    envKey: "AGENT_ONE_ORCAROUTER_API_KEY",
    factory: getOrcaRouter as ProviderFactory,
    priority: 155,
  },
  {
    id: "ovhcloud",
    label: "OVHcloud AI Endpoints",
    storageKey: "OVHCLOUD_API_KEY",
    envKey: "AGENT_ONE_OVHCLOUD_API_KEY",
    factory: getOvhcloud as ProviderFactory,
    priority: 156,
  },
  {
    id: "perplexity",
    label: "Perplexity",
    storageKey: "PERPLEXITY_API_KEY",
    envKey: "AGENT_ONE_PERPLEXITY_API_KEY",
    factory: getPerplexity as ProviderFactory,
    priority: 157,
  },
  {
    id: "phala",
    label: "Phala",
    storageKey: "PHALA_AI_API_KEY",
    envKey: "AGENT_ONE_PHALA_AI_API_KEY",
    factory: getPhala as ProviderFactory,
    priority: 158,
  },
  {
    id: "phase",
    label: "Phase Router",
    storageKey: "PHASE_API_KEY",
    envKey: "AGENT_ONE_PHASE_API_KEY",
    factory: getPhase as ProviderFactory,
    priority: 159,
  },
  {
    id: "poe",
    label: "Poe",
    storageKey: "POE_API_KEY",
    envKey: "AGENT_ONE_POE_API_KEY",
    factory: getPoe as ProviderFactory,
    priority: 160,
  },
  {
    id: "powerspring",
    label: "Powerspring",
    storageKey: "POWERSPRING_API_KEY",
    envKey: "AGENT_ONE_POWERSPRING_API_KEY",
    factory: getPowerspring as ProviderFactory,
    priority: 161,
  },
  {
    id: "prime",
    label: "Prime Intellect",
    storageKey: "PRIME_API_KEY",
    envKey: "AGENT_ONE_PRIME_API_KEY",
    factory: getPrime as ProviderFactory,
    priority: 162,
  },
  {
    id: "proxystacks",
    label: "ProxyStacks Relay",
    storageKey: "RELAY_API_KEY",
    envKey: "AGENT_ONE_RELAY_API_KEY",
    factory: getProxystacks as ProviderFactory,
    priority: 163,
  },
  {
    id: "qihang-ai",
    label: "QiHang AI",
    storageKey: "QIHANG_API_KEY",
    envKey: "AGENT_ONE_QIHANG_API_KEY",
    factory: getQihangAi as ProviderFactory,
    priority: 164,
  },
  {
    id: "qiniu",
    label: "Qiniu",
    storageKey: "QINIU_API_KEY",
    envKey: "AGENT_ONE_QINIU_API_KEY",
    factory: getQiniu as ProviderFactory,
    priority: 165,
  },
  {
    id: "quiver",
    label: "Quiver",
    storageKey: "QUIVER_AI_API_KEY",
    envKey: "AGENT_ONE_QUIVER_AI_API_KEY",
    factory: getQuiver as ProviderFactory,
    priority: 166,
  },
  {
    id: "rayline",
    label: "Rayline",
    storageKey: "RAYLINE_API_KEY",
    envKey: "AGENT_ONE_RAYLINE_API_KEY",
    factory: getRayline as ProviderFactory,
    priority: 167,
  },
  {
    id: "regolo-ai",
    label: "Regolo AI",
    storageKey: "REGOLO_API_KEY",
    envKey: "AGENT_ONE_REGOLO_API_KEY",
    factory: getRegoloAi as ProviderFactory,
    priority: 168,
  },
  {
    id: "requesty",
    label: "Requesty",
    storageKey: "REQUESTY_API_KEY",
    envKey: "AGENT_ONE_REQUESTY_API_KEY",
    factory: getRequesty as ProviderFactory,
    priority: 169,
  },
  {
    id: "routing-run",
    label: "routing.run",
    storageKey: "ROUTING_RUN_API_KEY",
    envKey: "AGENT_ONE_ROUTING_RUN_API_KEY",
    factory: getRoutingRun as ProviderFactory,
    priority: 170,
  },
  {
    id: "ruapi",
    label: "RuAPI",
    storageKey: "RUAPI_API_KEY",
    envKey: "AGENT_ONE_RUAPI_API_KEY",
    factory: getRuapi as ProviderFactory,
    priority: 171,
  },
  {
    id: "runcrate",
    label: "Runcrate",
    storageKey: "RUNCRATE_API_KEY",
    envKey: "AGENT_ONE_RUNCRATE_API_KEY",
    factory: getRuncrate as ProviderFactory,
    priority: 172,
  },
  {
    id: "sagg",
    label: "SAGG",
    storageKey: "SAGG_API_KEY",
    envKey: "AGENT_ONE_SAGG_API_KEY",
    factory: getSagg as ProviderFactory,
    priority: 173,
  },
  {
    id: "sakana",
    label: "Sakana",
    storageKey: "SAKANA_API_KEY",
    envKey: "AGENT_ONE_SAKANA_API_KEY",
    factory: getSakana as ProviderFactory,
    priority: 174,
  },
  {
    id: "salad-cloud",
    label: "SaladCloud AI Gateway",
    storageKey: "SALAD_CLOUD_API_KEY",
    envKey: "AGENT_ONE_SALAD_CLOUD_API_KEY",
    factory: getSaladCloud as ProviderFactory,
    priority: 175,
  },
  {
    id: "sambanova",
    label: "SambaNova",
    storageKey: "SAMBANOVA_API_KEY",
    envKey: "AGENT_ONE_SAMBANOVA_API_KEY",
    factory: getSambanova as ProviderFactory,
    priority: 176,
  },
  {
    id: "sandbase",
    label: "SandBase",
    storageKey: "SANDBASE_API_KEY",
    envKey: "AGENT_ONE_SANDBASE_API_KEY",
    factory: getSandbase as ProviderFactory,
    priority: 177,
  },
  {
    id: "sarvam",
    label: "Sarvam AI",
    storageKey: "SARVAM_API_KEY",
    envKey: "AGENT_ONE_SARVAM_API_KEY",
    factory: getSarvam as ProviderFactory,
    priority: 178,
  },
  {
    id: "saygm",
    label: "SayGM",
    storageKey: "SAYGM_API_KEY",
    envKey: "AGENT_ONE_SAYGM_API_KEY",
    factory: getSaygm as ProviderFactory,
    priority: 179,
  },
  {
    id: "scaleway",
    label: "Scaleway",
    storageKey: "SCALEWAY_API_KEY",
    envKey: "AGENT_ONE_SCALEWAY_API_KEY",
    factory: getScaleway as ProviderFactory,
    priority: 180,
  },
  {
    id: "scx-ai",
    label: "SCX.ai",
    storageKey: "SCX_API_KEY",
    envKey: "AGENT_ONE_SCX_API_KEY",
    factory: getScxAi as ProviderFactory,
    priority: 181,
  },
  {
    id: "sea-lion",
    label: "SEA-LION",
    storageKey: "SEA_LION_API_KEY",
    envKey: "AGENT_ONE_SEA_LION_API_KEY",
    factory: getSeaLion as ProviderFactory,
    priority: 182,
  },
  {
    id: "sensenova-token-plan",
    label: "SenseNova Token Plan",
    storageKey: "SENSENOVA_API_KEY",
    envKey: "AGENT_ONE_SENSENOVA_API_KEY",
    factory: getSensenovaTokenPlan as ProviderFactory,
    priority: 183,
  },
  {
    id: "sokkan",
    label: "SOKKAN Router",
    storageKey: "SOKKAN_API_KEY",
    envKey: "AGENT_ONE_SOKKAN_API_KEY",
    factory: getSokkan as ProviderFactory,
    priority: 184,
  },
  {
    id: "sparrowcodes",
    label: "SparrowCodes",
    storageKey: "SPARROWCODES_API_KEY",
    envKey: "AGENT_ONE_SPARROWCODES_API_KEY",
    factory: getSparrowcodes as ProviderFactory,
    priority: 185,
  },
  {
    id: "speka",
    label: "Speka",
    storageKey: "SPEKA_API_KEY",
    envKey: "AGENT_ONE_SPEKA_API_KEY",
    factory: getSpeka as ProviderFactory,
    priority: 186,
  },
  {
    id: "standardcompute",
    label: "Standard Compute",
    storageKey: "STANDARDCOMPUTE_API_KEY",
    envKey: "AGENT_ONE_STANDARDCOMPUTE_API_KEY",
    factory: getStandardcompute as ProviderFactory,
    priority: 187,
  },
  {
    id: "steadyrouter",
    label: "SteadyRouter",
    storageKey: "STEADYROUTER_API_KEY",
    envKey: "AGENT_ONE_STEADYROUTER_API_KEY",
    factory: getSteadyrouter as ProviderFactory,
    priority: 188,
  },
  {
    id: "submodel",
    label: "SubModel",
    storageKey: "SUBMODEL_INSTAGEN_ACCESS_KEY",
    envKey: "AGENT_ONE_SUBMODEL_INSTAGEN_ACCESS_KEY",
    factory: getSubmodel as ProviderFactory,
    priority: 189,
  },
  {
    id: "subq",
    label: "SubQ",
    storageKey: "SUBQ_API_KEY",
    envKey: "AGENT_ONE_SUBQ_API_KEY",
    factory: getSubq as ProviderFactory,
    priority: 190,
  },
  {
    id: "synthetic",
    label: "Synthetic",
    storageKey: "SYNTHETIC_API_KEY",
    envKey: "AGENT_ONE_SYNTHETIC_API_KEY",
    factory: getSynthetic as ProviderFactory,
    priority: 191,
  },
  {
    id: "synthorai",
    label: "Synthorai",
    storageKey: "SYNTHORAI_API_KEY",
    envKey: "AGENT_ONE_SYNTHORAI_API_KEY",
    factory: getSynthorai as ProviderFactory,
    priority: 192,
  },
  {
    id: "tapix",
    label: "Tapix AI",
    storageKey: "TAPIX_API_KEY",
    envKey: "AGENT_ONE_TAPIX_API_KEY",
    factory: getTapix as ProviderFactory,
    priority: 193,
  },
  {
    id: "teamorouter",
    label: "TeamoRouter",
    storageKey: "TEAMOROUTER_API_KEY",
    envKey: "AGENT_ONE_TEAMOROUTER_API_KEY",
    factory: getTeamorouter as ProviderFactory,
    priority: 194,
  },
  {
    id: "teapot-router",
    label: "Teapot Router",
    storageKey: "TEAPOT_ROUTER_API_KEY",
    envKey: "AGENT_ONE_TEAPOT_ROUTER_API_KEY",
    factory: getTeapotRouter as ProviderFactory,
    priority: 195,
  },
  {
    id: "tetrate",
    label: "Tetrate Agent Router Service",
    storageKey: "TARS_API_KEY",
    envKey: "AGENT_ONE_TARS_API_KEY",
    factory: getTetrate as ProviderFactory,
    priority: 196,
  },
  {
    id: "the-grid-ai",
    label: "The Grid",
    storageKey: "THEGRID_API_KEY",
    envKey: "AGENT_ONE_THEGRID_API_KEY",
    factory: getTheGridAi as ProviderFactory,
    priority: 197,
  },
  {
    id: "tinfoil",
    label: "Tinfoil",
    storageKey: "TINFOIL_API_KEY",
    envKey: "AGENT_ONE_TINFOIL_API_KEY",
    factory: getTinfoil as ProviderFactory,
    priority: 198,
  },
  {
    id: "toapis",
    label: "ToAPIs",
    storageKey: "TOAPIS_API_KEY",
    envKey: "AGENT_ONE_TOAPIS_API_KEY",
    factory: getToapis as ProviderFactory,
    priority: 199,
  },
  {
    id: "togetherai",
    label: "Together AI",
    storageKey: "TOGETHERAI_API_KEY",
    envKey: "AGENT_ONE_TOGETHERAI_API_KEY",
    factory: getTogetherAI as ProviderFactory,
    priority: 200,
  },
  {
    id: "tokengo",
    label: "TokenGo",
    storageKey: "TOKENGO_API_KEY",
    envKey: "AGENT_ONE_TOKENGO_API_KEY",
    factory: getTokengo as ProviderFactory,
    priority: 201,
  },
  {
    id: "tokenharbor",
    label: "Token Harbor",
    storageKey: "TOKENHARBOR_API_KEY",
    envKey: "AGENT_ONE_TOKENHARBOR_API_KEY",
    factory: getTokenharbor as ProviderFactory,
    priority: 202,
  },
  {
    id: "tokenify",
    label: "Tokenify",
    storageKey: "TOKENIFY_API_KEY",
    envKey: "AGENT_ONE_TOKENIFY_API_KEY",
    factory: getTokenify as ProviderFactory,
    priority: 203,
  },
  {
    id: "tokenlab",
    label: "TokenLab",
    storageKey: "TOKENLAB_API_KEY",
    envKey: "AGENT_ONE_TOKENLAB_API_KEY",
    factory: getTokenlab as ProviderFactory,
    priority: 204,
  },
  {
    id: "tokenrouter",
    label: "TokenRouter",
    storageKey: "TOKENROUTER_API_KEY",
    envKey: "AGENT_ONE_TOKENROUTER_API_KEY",
    factory: getTokenRouter as ProviderFactory,
    priority: 205,
  },
  {
    id: "tokenwatt",
    label: "TokenWatt",
    storageKey: "TOKENWATT_API_KEY",
    envKey: "AGENT_ONE_TOKENWATT_API_KEY",
    factory: getTokenwatt as ProviderFactory,
    priority: 206,
  },
  {
    id: "trustedrouter",
    label: "TrustedRouter",
    storageKey: "TRUSTEDROUTER_API_KEY",
    envKey: "AGENT_ONE_TRUSTEDROUTER_API_KEY",
    factory: getTrustedrouter as ProviderFactory,
    priority: 207,
  },
  {
    id: "trustedtokens",
    label: "TrustedTokens",
    storageKey: "TRUSTEDTOKENS_API_KEY",
    envKey: "AGENT_ONE_TRUSTEDTOKENS_API_KEY",
    factory: getTrustedtokens as ProviderFactory,
    priority: 208,
  },
  {
    id: "typhoon",
    label: "Typhoon",
    storageKey: "TYPHOON_API_KEY",
    envKey: "AGENT_ONE_TYPHOON_API_KEY",
    factory: getTyphoon as ProviderFactory,
    priority: 209,
  },
  {
    id: "umans-ai",
    label: "Umans AI",
    storageKey: "UMANS_AI_API_KEY",
    envKey: "AGENT_ONE_UMANS_AI_API_KEY",
    factory: getUmansAi as ProviderFactory,
    priority: 210,
  },
  {
    id: "uncensuredai",
    label: "UncensuredAI",
    storageKey: "UNCENSURED_API_KEY",
    envKey: "AGENT_ONE_UNCENSURED_API_KEY",
    factory: getUncensuredai as ProviderFactory,
    priority: 211,
  },
  {
    id: "unorouter",
    label: "UnoRouter",
    storageKey: "UNOROUTER_API_KEY",
    envKey: "AGENT_ONE_UNOROUTER_API_KEY",
    factory: getUnorouter as ProviderFactory,
    priority: 212,
  },
  {
    id: "unrestricted",
    label: "Unrestricted",
    storageKey: "UNRESTRICTED_API_KEY",
    envKey: "AGENT_ONE_UNRESTRICTED_API_KEY",
    factory: getUnrestricted as ProviderFactory,
    priority: 213,
  },
  {
    id: "uplinkswitch",
    label: "UplinkSwitch",
    storageKey: "UPLINKSWITCH_API_KEY",
    envKey: "AGENT_ONE_UPLINKSWITCH_API_KEY",
    factory: getUplinkswitch as ProviderFactory,
    priority: 214,
  },
  {
    id: "vancine",
    label: "Vancine",
    storageKey: "VANCINE_API_KEY",
    envKey: "AGENT_ONE_VANCINE_API_KEY",
    factory: getVancine as ProviderFactory,
    priority: 215,
  },
  {
    id: "venice",
    label: "Venice AI",
    storageKey: "VENICE_API_KEY",
    envKey: "AGENT_ONE_VENICE_API_KEY",
    factory: getVenice as ProviderFactory,
    priority: 216,
  },
  {
    id: "vercel",
    label: "Vercel AI Gateway",
    storageKey: "AI_GATEWAY_API_KEY",
    envKey: "AGENT_ONE_AI_GATEWAY_API_KEY",
    factory: getVercel as ProviderFactory,
    priority: 217,
  },
  {
    id: "vispark",
    label: "Vispark",
    storageKey: "VISPARK_LAB_API_KEY",
    envKey: "AGENT_ONE_VISPARK_LAB_API_KEY",
    factory: getVispark as ProviderFactory,
    priority: 218,
  },
  {
    id: "vivgrid",
    label: "Vivgrid",
    storageKey: "VIVGRID_API_KEY",
    envKey: "AGENT_ONE_VIVGRID_API_KEY",
    factory: getVivgrid as ProviderFactory,
    priority: 219,
  },
  {
    id: "void-ai",
    label: "Void AI",
    storageKey: "VOID_API_KEY",
    envKey: "AGENT_ONE_VOID_API_KEY",
    factory: getVoidAi as ProviderFactory,
    priority: 220,
  },
  {
    id: "vultr",
    label: "Vultr Inference",
    storageKey: "VULTR_API_KEY",
    envKey: "AGENT_ONE_VULTR_API_KEY",
    factory: getVultr as ProviderFactory,
    priority: 221,
  },
  {
    id: "wafer-ai",
    label: "Wafer",
    storageKey: "WAFER_AI_API_KEY",
    envKey: "AGENT_ONE_WAFER_AI_API_KEY",
    factory: getWaferAI as ProviderFactory,
    priority: 222,
  },
  {
    id: "wallaby",
    label: "Wallaby",
    storageKey: "WALLABY_API_KEY",
    envKey: "AGENT_ONE_WALLABY_API_KEY",
    factory: getWallaby as ProviderFactory,
    priority: 223,
  },
  {
    id: "wally",
    label: "Wally",
    storageKey: "WALLY_API_KEY",
    envKey: "AGENT_ONE_WALLY_API_KEY",
    factory: getWally as ProviderFactory,
    priority: 224,
  },
  {
    id: "wandb",
    label: "Weights & Biases",
    storageKey: "WANDB_API_KEY",
    envKey: "AGENT_ONE_WANDB_API_KEY",
    factory: getWandb as ProviderFactory,
    priority: 225,
  },
  {
    id: "xai",
    label: "xAI",
    storageKey: "XAI_API_KEY",
    envKey: "AGENT_ONE_XAI_API_KEY",
    factory: getXai as ProviderFactory,
    priority: 226,
  },
  {
    id: "xiaomi",
    label: "Xiaomi MiMo",
    storageKey: "XIAOMI_API_KEY",
    envKey: "AGENT_ONE_XIAOMI_API_KEY",
    factory: getXiaomi as ProviderFactory,
    priority: 227,
  },
  {
    id: "xpersona",
    label: "Xpersona",
    storageKey: "XPERSONA_API_KEY",
    envKey: "AGENT_ONE_XPERSONA_API_KEY",
    factory: getXpersona as ProviderFactory,
    priority: 228,
  },
  {
    id: "xxapi",
    label: "xxapi",
    storageKey: "XXAPI_API_KEY",
    envKey: "AGENT_ONE_XXAPI_API_KEY",
    factory: getXxapi as ProviderFactory,
    priority: 229,
  },
  {
    id: "zai",
    label: "Z.ai",
    storageKey: "ZAI_API_KEY",
    envKey: "AGENT_ONE_ZAI_API_KEY",
    factory: getZai as ProviderFactory,
    priority: 230,
  },
  {
    id: "zenifra",
    label: "Zenifra",
    storageKey: "ZENIFRA_AI_KEY",
    envKey: "AGENT_ONE_ZENIFRA_AI_KEY",
    factory: getZenifra as ProviderFactory,
    priority: 231,
  },
  {
    id: "zenmux",
    label: "ZenMux",
    storageKey: "ZENMUX_API_KEY",
    envKey: "AGENT_ONE_ZENMUX_API_KEY",
    factory: getZenmux as ProviderFactory,
    priority: 232,
  },
  {
    id: "zerogpu",
    label: "ZeroGPU",
    storageKey: "ZEROGPU_API_KEY",
    envKey: "AGENT_ONE_ZEROGPU_API_KEY",
    factory: getZerogpu as ProviderFactory,
    priority: 233,
  },
  {
    id: "zylo",
    label: "Zylo",
    storageKey: "ZYLO_API_KEY",
    envKey: "AGENT_ONE_ZYLO_API_KEY",
    factory: getZylo as ProviderFactory,
    priority: 234,
  },
] as const satisfies readonly ProviderDefinition[];

export type ProviderId = (typeof PROVIDER_REGISTRY)[number]["id"];
export type ProviderStorageKey = (typeof PROVIDER_REGISTRY)[number]["storageKey"];

export const PROVIDER_IDS = PROVIDER_REGISTRY.map((provider) => provider.id);

const providersById = new Map(PROVIDER_REGISTRY.map((provider) => [provider.id, provider]));
const providersByStorageKey = new Map(
  PROVIDER_REGISTRY.map((provider) => [provider.storageKey, provider]),
);

export function getProviderById(id: ProviderId): ProviderDefinition {
  const provider = providersById.get(id);
  if (!provider) {
    throw new Error(`Unknown provider: ${id}`);
  }

  return provider;
}

export function getProviderByStorageKey(key: ProviderStorageKey): ProviderDefinition {
  const provider = providersByStorageKey.get(key);
  if (!provider) {
    throw new Error(`Unknown storage key: ${key}`);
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
