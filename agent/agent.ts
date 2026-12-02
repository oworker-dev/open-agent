import { createOpenAI } from "@ai-sdk/openai";
import { defaultSettingsMiddleware, wrapLanguageModel } from "ai";
import { defineAgent, defineDynamic } from "eve";
import {
  AUTONOMY_EVAL_FIXTURE,
  createAutonomyEvalModel,
} from "../evals/fixture-model";
import {
  readAgentEvalContextWindowTokens,
  readAgentModelMaxOutputTokens,
} from "../lib/agent-profile";
import type { AgentReasoningLevel } from "@oworker/open-agent-contracts/runtime-config";
import {
  findAgentRuntimeModel,
  isAgentReasoningLevelForModel,
  readDeploymentAgentRuntimeConfig,
  resolveAgentRuntimeModel,
  runtimeDefinitionLimits,
} from "../lib/agent-runtime-config";
import { readAgentRuntimeConfig, resolveAgentModelContextWindow } from "./lib/runtime-config.ts";
import { registeredTurnPreferences, sessionConfigurationState } from "./lib/session-configuration.ts";
import { createProviderFetch, providerCacheUsageMiddleware } from "../lib/provider-http";
import { providerOutputBudgetMiddleware } from "../lib/provider-output-budget";
import { eveOwnedProviderRetryMiddleware } from "../lib/provider-retry-boundary";
import { assetModelInputMiddleware } from "./lib/asset-model-input.ts";
import { imageRootSession, type ImageContext } from "./lib/image-input.ts";

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: process.env.OPENAI_BASE_URL,
  fetch: createProviderFetch(),
});

const deploymentConfig = readDeploymentAgentRuntimeConfig();
const deploymentDefaultModel = resolveAgentRuntimeModel(
  deploymentConfig,
  deploymentConfig.defaultModelId,
);
const workflowWorld = process.env.WORKFLOW_TARGET_WORLD?.trim();
const evalFixtureModel = process.env.AGENT_EVAL_FIXTURE_MODEL === AUTONOMY_EVAL_FIXTURE
  ? createAutonomyEvalModel()
  : undefined;
const evalContextWindowTokens = evalFixtureModel
  ? readAgentEvalContextWindowTokens()
  : deploymentDefaultModel.contextWindowTokens;
const modelMaxOutputTokens = readAgentModelMaxOutputTokens();
const definitionLimits = runtimeDefinitionLimits(deploymentConfig);

function createAgentModel(
  providerModelId: string,
  reasoning?: AgentReasoningLevel,
  maxOutputTokens = modelMaxOutputTokens,
  imageContext?: ImageContext,
) {
  return wrapLanguageModel({
    middleware: [
      defaultSettingsMiddleware({
        settings: {
          providerOptions: {
            openai: {
              ...(reasoning ? { reasoningEffort: reasoning } : {}),
              store: false,
            },
          },
        },
      }),
      providerOutputBudgetMiddleware(Math.min(modelMaxOutputTokens, maxOutputTokens)),
      eveOwnedProviderRetryMiddleware,
      ...(process.env.AGENT_PROVIDER_CACHE_DIAGNOSTICS === "1" ? [providerCacheUsageMiddleware] : []),
      ...(imageContext ? [assetModelInputMiddleware(imageContext)] : []),
    ],
    model: openai(providerModelId),
  });
}

export default defineAgent({
  build: { externalDependencies: ["sharp"] },
  description: "A general-purpose autonomous agent for research, software, and knowledge work.",
  model: defineDynamic((ctx) => {
        if (evalFixtureModel) {
          return {
            model: evalFixtureModel,
            modelContextWindowTokens: evalContextWindowTokens,
          };
        }
        const config = readAgentRuntimeConfig(ctx);
        const attributes = ctx.session.auth.current?.attributes;
        const preferences = registeredTurnPreferences.get();
        const requestedModel = preferences ? preferences.modelId : attributes?.agentModelId;
        const requestedReasoning = preferences ? preferences.reasoning : attributes?.agentReasoning;
        const model = findAgentRuntimeModel(config, requestedModel) ??
          resolveAgentRuntimeModel(config, config.defaultModelId);
        const reasoning = isAgentReasoningLevelForModel(model, requestedReasoning)
          ? requestedReasoning
          : model.defaultReasoning;

        const sessionConfig = sessionConfigurationState.get()?.configuration;
        return {
          model: createAgentModel(model.providerModelId, reasoning, model.maxOutputTokens, { session: {
            id: ctx.session.id,
            auth: ctx.session.auth,
            parent: { rootSessionId: imageRootSession.get() ?? ctx.session.id },
          } }),
          modelContextWindowTokens: resolveAgentModelContextWindow(
            ctx, model, deploymentConfig, sessionConfig && "modelWindows" in sessionConfig ? sessionConfig.modelWindows : undefined,
          ),
          modelOptions: {
            providerOptions: {
              openai: {
                reasoningEffort: reasoning,
                // Eve owns durable history, so never depend on provider-side item storage.
                store: false,
              },
            },
          },
        };
  }),
  reasoning: "provider-default",
  compaction: {
    thresholdPercent: deploymentConfig.compaction.thresholdPercent,
  },
  limits: {
    ...definitionLimits,
  },
  experimental: {
    workflow: { ...(workflowWorld ? { world: workflowWorld } : {}), retention: "default" },
  },
});
