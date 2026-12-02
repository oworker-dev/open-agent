"use client";

import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  FileIcon,
  ImageIcon,
  LoaderCircleIcon,
  MonitorIcon,
  PanelRightCloseIcon,
  RefreshCwIcon,
  SquareIcon,
  UsersRoundIcon,
  XIcon,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { StaticMarkdownText } from "../assistant-ui/markdown-text.js";
import { WebPreview } from "../assistant-ui/web-preview.js";
import { ArtifactCard } from "../assistant-ui/artifact-card.js";
import {
  Attachment,
  AttachmentAction,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from "../ui/attachment.js";
import { Button } from "../ui/button.js";
import { cn } from "../utils.js";
import type { AgentSessionAsset, AgentSessionDeliverable } from "./contracts.js";
import type { AgentLocale } from "./i18n.js";
import { deliverableExpired, mergeSessionDeliverables, publicationVersionLabel, splitSessionDeliverables } from "./session-deliverables.js";
import { useAssetDownload, useAssetPreview, useAssetText } from "./asset-preview.js";

export type AgentSecondaryTab = "home" | "children" | "assets" | "deliverables";
export type AgentSecondaryChild = {
  readonly childSessionId: string;
  readonly nickname: string;
  readonly status: string;
  readonly task?: string;
};

type AgentSecondaryContentTab = {
  readonly id: string;
  readonly kind: "child";
  readonly sessionId: string;
  readonly title: string;
} | {
  readonly deliverable: AgentSessionDeliverable;
  readonly id: string;
  readonly kind: "deliverable";
  readonly overviewRoute: "assets" | "deliverables";
  readonly title: string;
};

export function AgentSecondaryView({
  assetUrl,
  assets = [],
  assetsError,
  assetsLoading = false,
  childContent,
  children,
  closingChildren = new Set(),
  childControlError,
  deliverables,
  deliverablesError,
  deliverablesLoading,
  locale,
  onClose,
  onCloseChild,
  onHideChild,
  onOpenAsset,
  onOpenChild,
  onOpenDeliverable,
  onRefreshAssets,
  onRefreshDeliverables,
  onSelectTab,
  requestedDeliverable,
  requestedChild,
  requestedDeliverableRequestId,
  tab,
}: {
  readonly assetUrl?: (assetId: string) => string;
  readonly assets?: readonly AgentSessionAsset[];
  readonly assetsError?: string;
  readonly assetsLoading?: boolean;
  readonly childContent?: ReactNode;
  readonly children: readonly AgentSecondaryChild[];
  readonly closingChildren?: ReadonlySet<string>;
  readonly childControlError?: string;
  readonly deliverables?: readonly AgentSessionDeliverable[];
  readonly deliverablesError?: string;
  readonly deliverablesLoading?: boolean;
  readonly locale: AgentLocale;
  readonly onClose: () => void;
  readonly onCloseChild?: (sessionId: string) => void | Promise<void>;
  readonly onHideChild?: () => void;
  readonly onOpenAsset?: (asset: AgentSessionAsset) => void;
  readonly onOpenChild: (sessionId: string) => void;
  readonly onOpenDeliverable?: (deliverable: AgentSessionDeliverable) => void;
  readonly onRefreshAssets?: () => void;
  readonly onRefreshDeliverables?: () => void;
  /** Legacy route callback retained for alpha SDK compatibility. */
  readonly onSelectTab?: (tab: AgentSecondaryTab) => void;
  readonly requestedDeliverable?: AgentSessionDeliverable;
  readonly requestedChild?: { readonly sessionId: string; readonly requestId: number };
  readonly requestedDeliverableRequestId?: number;
  /** Legacy initial route retained for alpha SDK compatibility. */
  readonly tab?: AgentSecondaryTab;
}) {
  const isZh = locale === "zh-CN";
  const deliverableGroups = useMemo(
    () => splitSessionDeliverables(mergeSessionDeliverables(deliverables, assets)),
    [assets, deliverables],
  );
  const [overviewRoute, setOverviewRoute] = useState<AgentSecondaryTab>(normalizeOverviewRoute(tab));
  const [openTabs, setOpenTabs] = useState<readonly AgentSecondaryContentTab[]>([]);
  const [activeTabId, setActiveTabId] = useState("home");
  const consumedDeliverableRequestId = useRef<number | undefined>(undefined);
  const consumedChildRequestId = useRef<number | undefined>(undefined);
  const activeTab = openTabs.find((candidate) => candidate.id === activeTabId);
  const selectedDeliverable = activeTab?.kind === "deliverable" ? activeTab.deliverable : undefined;
  const currentDeliverable = selectedDeliverable && deliverables?.find(
    (item) => item.kind === selectedDeliverable.kind && item.id === selectedDeliverable.id,
  );
  const tabTitle = (contentTab: AgentSecondaryContentTab) => contentTab.kind === "child"
    ? children.find((child) => child.childSessionId === contentTab.sessionId)?.nickname ?? contentTab.title
    : contentTab.title;

  const selectOverviewRoute = useCallback((route: AgentSecondaryTab) => {
    const normalized = normalizeOverviewRoute(route);
    setOverviewRoute(normalized);
    setActiveTabId("home");
    onHideChild?.();
    onSelectTab?.(normalized);
  }, [onHideChild, onSelectTab]);

  const openChild = useCallback((child: AgentSecondaryChild) => {
    const contentTab: AgentSecondaryContentTab = {
      id: `child:${child.childSessionId}`,
      kind: "child",
      sessionId: child.childSessionId,
      title: child.nickname,
    };
    setOpenTabs((current) => upsertContentTab(current, contentTab));
    setActiveTabId(contentTab.id);
    onOpenChild(child.childSessionId);
  }, [onOpenChild]);

  useEffect(() => {
    if (!requestedChild || consumedChildRequestId.current === requestedChild.requestId) return;
    consumedChildRequestId.current = requestedChild.requestId;
    openChild(children.find((child) => child.childSessionId === requestedChild.sessionId) ?? {
      childSessionId: requestedChild.sessionId,
      nickname: isZh ? "子代理" : "Sub-agent",
      status: "starting",
    });
  }, [children, isZh, openChild, requestedChild]);

  const openDeliverable = useCallback((deliverable: AgentSessionDeliverable) => {
    if (onOpenDeliverable) {
      onOpenDeliverable(deliverable);
      return;
    }
    const contentTab: AgentSecondaryContentTab = {
      deliverable,
      id: `deliverable:${deliverable.kind}:${deliverable.id}`,
      kind: "deliverable",
      overviewRoute: deliverable.kind === "asset" ? "assets" : "deliverables",
      title: deliverable.title,
    };
    setOpenTabs((current) => upsertContentTab(current, contentTab));
    setActiveTabId(contentTab.id);
    onHideChild?.();
    if (deliverable.kind === "asset") {
      const asset = assets.find((candidate) => candidate.assetId === deliverable.id);
      if (asset) onOpenAsset?.(asset);
    }
  }, [assets, onHideChild, onOpenAsset, onOpenDeliverable]);

  useEffect(() => {
    if (!requestedDeliverable || requestedDeliverableRequestId === undefined) return;
    if (consumedDeliverableRequestId.current === requestedDeliverableRequestId) return;
    consumedDeliverableRequestId.current = requestedDeliverableRequestId;
    openDeliverable(requestedDeliverable);
  }, [openDeliverable, requestedDeliverable, requestedDeliverableRequestId]);

  const activateContentTab = (contentTab: AgentSecondaryContentTab) => {
    setActiveTabId(contentTab.id);
    if (contentTab.kind === "child") onOpenChild(contentTab.sessionId);
    else onHideChild?.();
  };
  const closeContentTab = (contentTab: AgentSecondaryContentTab) => {
    setOpenTabs((current) => current.filter((candidate) => candidate.id !== contentTab.id));
    if (activeTabId === contentTab.id) {
      setActiveTabId("home");
      onHideChild?.();
    }
  };

  const headerTitle = (activeTab ? tabTitle(activeTab) : undefined) ?? (overviewRoute === "children"
    ? (isZh ? "子代理" : "Sub-agents")
    : overviewRoute === "deliverables"
      ? (isZh ? "发布资产" : "Published assets")
      : overviewRoute === "assets"
        ? (isZh ? "会话资产" : "Session assets")
      : (isZh ? "工作区" : "Workspace"));

  return (
    <aside className="flex h-full min-h-0 min-w-0 flex-col bg-background" data-agent-secondary-view>
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border/70 px-3">
        {activeTab || overviewRoute !== "home" ? (
          <Button
            aria-label={activeTab ? (isZh ? "返回列表" : "Back to list") : (isZh ? "返回概览" : "Back to overview")}
            onClick={() => selectOverviewRoute(activeTab?.kind === "child" ? "children" : activeTab?.kind === "deliverable" ? activeTab.overviewRoute : "home")}
            size="icon-sm"
            variant="ghost"
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
        ) : null}
        {openTabs.length > 0 ? (
          <h2 className="sr-only">{headerTitle}</h2>
        ) : null}
        {openTabs.length > 0 ? (
          <SecondaryTabBar aria-label={isZh ? "已打开内容" : "Open content"}>
            {openTabs.map((contentTab) => (
              <div className={cn("group/tab flex w-40 shrink-0 items-center rounded-md", activeTabId === contentTab.id && "bg-accent")} key={contentTab.id}>
                <TabButton active={activeTabId === contentTab.id} label={tabTitle(contentTab)} onClick={() => activateContentTab(contentTab)} />
                <button aria-label={`${isZh ? "关闭" : "Close"} ${tabTitle(contentTab)}`} className="mr-1 flex size-5 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-background/80 hover:text-foreground" onClick={() => closeContentTab(contentTab)} type="button">
                  <XIcon className="size-3" />
                </button>
              </div>
            ))}
          </SecondaryTabBar>
        ) : (
          <h2 className="min-w-0 flex-1 truncate text-sm font-medium">{headerTitle}</h2>
        )}
        <Button aria-label={isZh ? "关闭副视图" : "Close side view"} onClick={onClose} size="icon-sm" variant="ghost">
          <PanelRightCloseIcon className="size-4" />
        </Button>
      </header>

      {activeTabId === "home" ? (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {overviewRoute === "home" ? <Overview
              assetCount={deliverableGroups.assets.length}
              childCount={children.length}
              publicationCount={deliverableGroups.publications.length}
              isZh={isZh}
              onChildren={() => selectOverviewRoute("children")}
              onAssets={() => selectOverviewRoute("assets")}
              onPublications={() => selectOverviewRoute("deliverables")}
            /> : null}
            {overviewRoute === "children" ? <>
              {childControlError ? <p className="mb-2 text-xs text-destructive" role="alert">{childControlError}</p> : null}
              <ChildList children={children} closing={closingChildren} isZh={isZh} onClose={onCloseChild} onOpen={openChild} />
            </> : null}
            {overviewRoute === "assets" ? <SessionAssetList
              assetUrl={assetUrl}
              assets={deliverableGroups.assets}
              error={assetsError}
              isZh={isZh}
              loading={assetsLoading}
              onOpen={openDeliverable}
              onRefresh={onRefreshAssets ?? (() => undefined)}
            /> : null}
            {overviewRoute === "deliverables" ? <DeliverableList
              deliverables={deliverableGroups.publications}
              error={deliverablesError}
              isZh={isZh}
              loading={deliverablesLoading ?? false}
              onOpen={openDeliverable}
              onRefresh={onRefreshDeliverables ?? (() => undefined)}
            /> : null}
          </div>
        </>
      ) : activeTab?.kind === "child" ? (
        <div className="flex min-h-0 flex-1 flex-col">{childContent ?? <EmptyState label={isZh ? "子代理会话不可用" : "Sub-agent session unavailable"} />}</div>
      ) : selectedDeliverable ? (
        <DeliverablePreview assetUrl={assetUrl} deliverable={currentDeliverable ?? selectedDeliverable} locale={locale} />
      ) : null}
    </aside>
  );
}

function Overview({ assetCount, childCount, isZh, onAssets, onChildren, onPublications, publicationCount }: { readonly assetCount: number; readonly childCount: number; readonly isZh: boolean; readonly onAssets: () => void; readonly onChildren: () => void; readonly onPublications: () => void; readonly publicationCount: number }) {
  return <div className="grid gap-2">
    <OverviewCard count={childCount} icon={<UsersRoundIcon className="size-4" />} label={isZh ? "子代理" : "Sub-agents"} onClick={onChildren} />
    <OverviewCard count={assetCount} icon={<FileIcon className="size-4" />} label={isZh ? "会话资产" : "Session assets"} onClick={onAssets} />
    <OverviewCard count={publicationCount} icon={<MonitorIcon className="size-4" />} label={isZh ? "发布资产" : "Published assets"} onClick={onPublications} />
    <p className="px-1 pt-2 text-xs leading-5 text-muted-foreground">{isZh ? "子代理对话和 Agent 发布的文件、图片、网站会保留为会话级可访问引用。" : "Sub-agent conversations and Agent-published files, images, and websites remain accessible from this session."}</p>
  </div>;
}

function ChildList({ children, closing, isZh, onClose, onOpen }: { readonly children: readonly AgentSecondaryChild[]; readonly closing: ReadonlySet<string>; readonly isZh: boolean; readonly onClose?: (sessionId: string) => void | Promise<void>; readonly onOpen: (child: AgentSecondaryChild) => void }) {
  if (children.length === 0) return <EmptyState label={isZh ? "还没有子代理" : "No sub-agents yet"} />;
  return <div className="divide-y divide-border/50">{children.map((child) => (
    <div className="flex items-center gap-1" key={child.childSessionId}>
    <button className="flex min-w-0 flex-1 items-center gap-3 px-1 py-3 text-left hover:bg-accent/60" onClick={() => onOpen(child)} type="button">
      <span className={cn("size-2 shrink-0 rounded-full", childStatusColor(child.status))} />
      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{child.nickname}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{child.status === "closed" ? (isZh ? "已关闭" : "Closed") : child.task || child.status}</span></span>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </button>
    {onClose && child.status !== "closed" ? <Button
      aria-label={`${isZh ? "关闭子代理" : "Close sub-agent"} ${child.nickname}`}
      disabled={closing.has(child.childSessionId)}
      onClick={() => void onClose(child.childSessionId)}
      size="icon-sm"
      title={isZh ? "结束子代理会话" : "End sub-agent session"}
      variant="ghost"
    >{closing.has(child.childSessionId) ? <LoaderCircleIcon className="size-3.5 animate-spin" /> : <SquareIcon className="size-3.5" />}</Button> : null}
    </div>
  ))}</div>;
}

function SessionAssetList({ assetUrl, assets, error, isZh, loading, onOpen, onRefresh }: { readonly assetUrl?: (assetId: string) => string; readonly assets: readonly AgentSessionDeliverable[]; readonly error?: string; readonly isZh: boolean; readonly loading: boolean; readonly onOpen: (deliverable: AgentSessionDeliverable) => void; readonly onRefresh: () => void }) {
  return <div>
    <div className="mb-2 flex items-center justify-between"><span className="text-xs text-muted-foreground">{isZh ? "当前会话" : "Current session"}</span><Button aria-label={isZh ? "刷新会话资产" : "Refresh session assets"} disabled={loading} onClick={onRefresh} size="icon-sm" variant="ghost"><RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} /></Button></div>
    {error ? <p className="rounded-md bg-destructive/5 px-2.5 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
    {assets.length > 0 ? <div className="flex min-w-0 flex-col gap-2">{assets.map((asset) => <SessionAssetRow assetUrl={assetUrl} deliverable={asset} key={`${asset.kind}:${asset.id}`} onOpen={() => onOpen(asset)} />)}</div> : loading ? <EmptyState label={isZh ? "加载中…" : "Loading…"} /> : <EmptyState label={isZh ? "当前会话还没有资产" : "No session assets"} />}
  </div>;
}

function DeliverableList({ deliverables, error, isZh, loading, onOpen, onRefresh }: { readonly deliverables: readonly AgentSessionDeliverable[]; readonly error?: string; readonly isZh: boolean; readonly loading: boolean; readonly onOpen: (deliverable: AgentSessionDeliverable) => void; readonly onRefresh: () => void }) {
  return <div>
    <div className="mb-2 flex items-center justify-between"><span className="text-xs text-muted-foreground">{isZh ? "Agent 发布" : "Agent publications"}</span><Button aria-label={isZh ? "刷新发布资产" : "Refresh published assets"} disabled={loading} onClick={onRefresh} size="icon-sm" variant="ghost"><RefreshCwIcon className={cn("size-3.5", loading && "animate-spin")} /></Button></div>
    {error ? <p className="rounded-md bg-destructive/5 px-2.5 py-2 text-xs text-destructive" role="alert">{error}</p> : null}
    {deliverables.length > 0 ? <div className="flex min-w-0 flex-col gap-2">{deliverables.map((deliverable) => <PublishedDeliverableRow deliverable={deliverable} isZh={isZh} key={`${deliverable.kind}:${deliverable.id}`} onOpen={() => onOpen(deliverable)} />)}</div> : loading ? <EmptyState label={isZh ? "加载中…" : "Loading…"} /> : <EmptyState label={isZh ? "当前会话还没有发布资产" : "No published assets"} />}
  </div>;
}

function SessionAssetRow({ assetUrl, deliverable, onOpen }: { readonly assetUrl?: (assetId: string) => string; readonly deliverable: AgentSessionDeliverable; readonly onOpen: () => void }) {
  const url = deliverableUrl(deliverable, assetUrl);
  const image = deliverable.mediaType?.startsWith("image/") ?? false;
  const { url: previewUrl } = useAssetPreview(image ? url : undefined);
  const download = useAssetDownload(url, deliverable.title);
  return <Attachment className="w-full max-w-none" size="sm" state="done">
    <button aria-label={`${image ? "Preview" : "Open"} ${deliverable.title}`} className="flex min-w-0 flex-1 items-center gap-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50" onClick={onOpen} type="button">
      <AttachmentMedia variant={image ? "image" : "icon"}>{image && previewUrl ? <img alt="" className="size-full object-cover" loading="lazy" src={previewUrl} /> : <FileIcon className="size-4" />}</AttachmentMedia>
      <AttachmentContent><AttachmentTitle>{deliverable.title}</AttachmentTitle><AttachmentDescription>{sessionAssetMeta(deliverable)}</AttachmentDescription></AttachmentContent>
    </button>
    {download.error ? <span className="text-xs text-destructive" role="alert">{download.error}</span> : null}
    <AttachmentAction aria-label="Download asset" disabled={download.loading} onClick={() => void download.download()} title={download.loading ? "Preparing download…" : "Download asset"}><DownloadIcon className="size-3.5" /></AttachmentAction>
  </Attachment>;
}

function PublishedDeliverableRow({ deliverable, isZh, onOpen }: { readonly deliverable: AgentSessionDeliverable; readonly isZh: boolean; readonly onOpen: () => void }) {
  const image = deliverable.mediaType?.startsWith("image/") ?? false;
  return <ArtifactCard
    aria-label={`${isZh ? "打开" : "Open"} ${deliverable.title}`}
    disabled={deliverableExpired(deliverable)}
    icon={deliverable.kind === "website-preview" ? <MonitorIcon className="size-4" /> : image ? <ImageIcon className="size-4" /> : undefined}
    meta={deliverableMeta(deliverable, isZh)}
    onClick={onOpen}
    title={deliverable.alias ?? deliverable.title}
  />;
}

function DeliverablePreview({ assetUrl, deliverable, locale }: { readonly assetUrl?: (assetId: string) => string; readonly deliverable: AgentSessionDeliverable; readonly locale: AgentLocale }) {
  const url = deliverableUrl(deliverable, assetUrl);
  if (deliverable.kind === "website-preview") return <WebsitePreview title={deliverable.title} url={url} />;
  return <FilePreview deliverable={deliverable} locale={locale} url={url} />;
}

function WebsitePreview({ title, url }: { readonly title: string; readonly url: string }) {
  const [loading, setLoading] = useState(true);
  const [generation, setGeneration] = useState(0);
  const origin = safeDisplayOrigin(url);
  return <WebPreview
    className="min-h-0 flex-1"
    loading={loading}
    onOpenExternal={() => window.open(url, "_blank", "noopener,noreferrer")}
    onReload={() => { setLoading(true); setGeneration((value) => value + 1); }}
    origin={origin}
  >
    <iframe
      className="size-full min-h-[20rem] border-0 bg-white"
      key={generation}
      onLoad={() => setLoading(false)}
      sandbox="allow-forms allow-modals allow-popups allow-popups-to-escape-sandbox allow-scripts allow-same-origin"
      src={url}
      title={title}
    />
  </WebPreview>;
}

function FilePreview({ deliverable, locale, url }: { readonly deliverable: AgentSessionDeliverable; readonly locale: AgentLocale; readonly url: string }) {
  const isImage = deliverable.mediaType?.startsWith("image/") ?? false;
  const isText = deliverable.mediaType?.startsWith("text/") || /\.(?:md|markdown|txt|json|csv|html|css|js|ts|tsx|jsx)$/iu.test(deliverable.title);
  const { url: previewUrl, error: previewError } = useAssetPreview(isImage ? url : undefined);
  const { text, error, truncated, retry } = useAssetText(isText && !isImage ? url : undefined);
  const download = useAssetDownload(url, deliverable.title);
  if (isImage) return <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto bg-muted/20 p-4">{previewUrl ? <img alt={deliverable.title} className="max-h-[calc(100vh-7rem)] max-w-full rounded-md object-contain" src={previewUrl} /> : <p role={previewError ? "alert" : "status"}>{previewError ?? (locale === "zh-CN" ? "加载中…" : "Loading…")}</p>}</div>;
  if (isText) return <div className="min-h-0 flex-1 overflow-auto p-4">{error ? <div className="space-y-2"><p className="text-sm text-destructive" role="alert">{error}</p><Button onClick={retry} size="sm" variant="outline">{locale === "zh-CN" ? "重试" : "Retry"}</Button></div> : text === undefined ? <p className="text-sm text-muted-foreground">{locale === "zh-CN" ? "加载中…" : "Loading…"}</p> : <>{truncated ? <p className="mb-3 text-sm text-muted-foreground" role="status">{locale === "zh-CN" ? "内容较长，仅显示前 512 KiB。下载可查看完整文件。" : "Showing the first 512 KiB. Download to view the complete file."}</p> : null}{/\.(?:md|markdown)$/iu.test(deliverable.title) ? <article className="prose prose-sm max-w-none dark:prose-invert"><StaticMarkdownText text={text} /></article> : <pre className="whitespace-pre-wrap break-words rounded-md bg-muted/40 p-3 font-mono text-xs leading-5">{text}</pre>}<Button className="mt-3" disabled={download.loading} onClick={() => void download.download()} size="sm" variant="outline"><DownloadIcon className="size-3.5" />{locale === "zh-CN" ? "下载完整文件" : "Download complete file"}</Button>{download.error ? <p className="mt-2 text-sm text-destructive" role="alert">{download.error}</p> : null}</>}</div>;
  return <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 p-6 text-center"><FileIcon className="size-8 text-muted-foreground" /><p className="text-sm text-muted-foreground">{locale === "zh-CN" ? "此文件类型不支持在线预览" : "This file type is not previewable online"}</p><Button disabled={download.loading} onClick={() => void download.download()} size="sm" variant="outline"><DownloadIcon className="size-3.5" />{locale === "zh-CN" ? "下载文件" : "Download"}</Button>{download.error ? <p className="text-sm text-destructive" role="alert">{download.error}</p> : null}</div>;
}

function TabButton({ active, count, label, onClick }: { readonly active: boolean; readonly count?: number; readonly label: string; readonly onClick: () => void }) {
  return <button aria-current={active ? "page" : undefined} className={cn("min-w-0 flex-1 truncate rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground", active && "font-medium text-foreground")} onClick={onClick} title={label} type="button">{label}{count ? <span className="ml-1 tabular-nums">{count}</span> : null}</button>;
}

function SecondaryTabBar({ children, ...props }: { readonly children: ReactNode; readonly "aria-label": string }) {
  const drag = useRef<{ readonly startX: number; readonly scrollLeft: number } | undefined>(undefined);
  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "touch" || event.button !== 0) return;
    // Do not capture the pointer here. Capturing on pointerdown retargets the
    // browser's subsequent click to the nav and can swallow an ordinary tab
    // activation after returning from a preview. Native touch scrolling still
    // handles mobile; mouse dragging remains available while over the tab bar.
    drag.current = { startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft };
  };
  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const state = drag.current;
    if (!state) return;
    event.currentTarget.scrollLeft = state.scrollLeft - (event.clientX - state.startX);
  };
  const stopDragging = () => { drag.current = undefined; };
  return <nav
    {...props}
    className="flex min-w-0 flex-1 cursor-grab touch-pan-x select-none items-center gap-1 overflow-x-auto overscroll-x-contain active:cursor-grabbing"
    onPointerCancel={stopDragging}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={stopDragging}
  >{children}</nav>;
}

function OverviewCard({ count, icon, label, onClick }: { readonly count: number; readonly icon: ReactNode; readonly label: string; readonly onClick: () => void }) {
  return <button className="flex items-center gap-3 rounded-lg border border-border/70 bg-card px-3 py-3 text-left transition-colors hover:border-border hover:bg-accent/40" onClick={onClick} type="button"><span className="text-muted-foreground">{icon}</span><span className="min-w-0 flex-1 text-sm font-medium">{label}</span><span className="text-xs tabular-nums text-muted-foreground">{count}</span><ChevronRightIcon className="size-4 text-muted-foreground" /></button>;
}

function upsertContentTab(tabs: readonly AgentSecondaryContentTab[], next: AgentSecondaryContentTab): readonly AgentSecondaryContentTab[] {
  return tabs.some((tab) => tab.id === next.id) ? tabs.map((tab) => tab.id === next.id ? next : tab) : [...tabs, next];
}

function normalizeOverviewRoute(tab: AgentSecondaryTab | undefined): AgentSecondaryTab {
  return tab === "children" || tab === "assets" || tab === "deliverables" ? tab : "home";
}

function deliverableUrl(deliverable: AgentSessionDeliverable, assetUrl?: (assetId: string) => string): string {
  return deliverable.kind === "asset" ? assetUrl?.(deliverable.id) ?? deliverable.url : deliverable.url;
}

function sessionAssetMeta(deliverable: AgentSessionDeliverable): string {
  return [deliverable.mediaType, formatBytes(deliverable.sizeBytes)].filter(Boolean).join(" · ");
}

function deliverableMeta(deliverable: AgentSessionDeliverable, isZh: boolean): string {
  const title = deliverable.alias && deliverable.title !== deliverable.alias ? deliverable.title : undefined;
  const kind = deliverable.kind === "website-preview" ? (isZh ? "网站预览" : "Website preview") : (isZh ? "发布资产" : "Published artifact");
  const version = publicationVersionLabel(deliverable.version);
  const fileCount = deliverable.fileCount ? `${deliverable.fileCount} ${isZh ? "个文件" : "files"}` : undefined;
  return [kind, deliverableExpired(deliverable) ? (isZh ? "已过期" : "Expired") : undefined, version, title, fileCount, deliverable.mediaType, formatBytes(deliverable.sizeBytes)].filter(Boolean).join(" · ");
}

function childStatusColor(status: string): string {
  if (status === "running" || status === "starting") return "bg-amber-500";
  if (status === "completed") return "bg-emerald-500";
  if (status === "failed") return "bg-destructive";
  return "bg-muted-foreground/50";
}

function safeDisplayOrigin(url: string): string {
  try { return new URL(url, window.location.origin).host; } catch { return url; }
}

function EmptyState({ label }: { readonly label: string }) { return <p className="px-1 py-8 text-center text-sm text-muted-foreground">{label}</p>; }
function formatBytes(value: number | undefined): string | undefined { if (value === undefined) return undefined; if (value < 1024) return `${value} B`; if (value < 1024 * 1024) return `${Math.round(value / 1024)} KB`; if (value < 1024 * 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`; return `${(value / 1024 / 1024 / 1024).toFixed(1)} GB`; }
