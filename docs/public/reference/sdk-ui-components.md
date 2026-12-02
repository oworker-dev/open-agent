---
title: UI 组件类型
description: 公开 ui 与 assistant-ui 子路径的源码声明。
---

# UI 组件类型

> 本页由当前源码自动生成。修改实现后运行 `npm run docs:generate`，不要手工编辑生成内容。

下方 Import 列只列公开入口；辅助模块为声明依赖，不建议宿主直接引用内部路径。工作区接口见 [UI SDK](sdk-ui.md)。

## assistant-ui/artifact-card

Import：`@oworker/open-agent-ui/assistant-ui/artifact-card`

```ts
import type { ComponentProps, ReactNode } from "react";
export declare function ArtifactCard({ className, icon, meta, title, ...props }: Omit<ComponentProps<"button">, "children" | "title"> & {
    readonly icon?: ReactNode;
    readonly meta: string;
    readonly title: string;
}): import("react/jsx-runtime").JSX.Element;
```

## assistant-ui/composer-trigger-popover

Import：`@oworker/open-agent-ui/assistant-ui/composer-trigger-popover`

```ts
import { type ComponentPropsWithoutRef, type FC } from "react";
import { ComposerPrimitive, type Unstable_DirectiveFormatter, type Unstable_TriggerItem } from "@assistant-ui/react";
type IconComponent = FC<{
    className?: string;
}>;
type DirectiveBehaviorProps = {
    formatter?: Unstable_DirectiveFormatter | undefined;
    onInserted?: ((item: Unstable_TriggerItem) => void) | undefined;
};
type ActionBehaviorProps = {
    formatter?: Unstable_DirectiveFormatter | undefined;
    onExecute: (item: Unstable_TriggerItem) => void;
    removeOnExecute?: boolean | undefined;
};
type ComposerTriggerPopoverBaseProps = Omit<ComponentPropsWithoutRef<typeof ComposerPrimitive.Unstable_TriggerPopover>, "children"> & {
    iconMap?: Record<string, IconComponent>;
    fallbackIcon?: IconComponent;
    backLabel?: string;
    emptyCategoriesLabel?: string;
    emptyItemsLabel?: string;
    loadingLabel?: string;
};
type ComposerTriggerPopoverProps = ComposerTriggerPopoverBaseProps & ({
    directive: DirectiveBehaviorProps;
    action?: never;
} | {
    action: ActionBehaviorProps;
    directive?: never;
});
export declare const ComposerTriggerPopover: FC<ComposerTriggerPopoverProps>;
export {};
```

## assistant-ui/context-display

Import：`@oworker/open-agent-ui/assistant-ui/context-display`

```ts
import type { ThreadTokenUsage } from "@assistant-ui/react-ai-sdk";
import { type FC, type ReactNode } from "react";
export type ContextDisplayLabels = {
    readonly cacheWrite: string;
    readonly cachedInput: string;
    readonly contextUsage: string;
    readonly estimatedCost: string;
    readonly input: string;
    readonly of: string;
    readonly output: string;
    readonly reasoning: string;
    readonly sessionUsage: string;
};
type ExtendedThreadTokenUsage = ThreadTokenUsage & {
    readonly cacheWriteTokens?: number;
    readonly costUsd?: number;
};
type PresetProps = {
    modelContextWindow: number;
    className?: string;
    label?: string;
    labels?: Partial<ContextDisplayLabels>;
    side?: "top" | "bottom" | "left" | "right";
    usage?: ExtendedThreadTokenUsage | undefined;
    sessionUsage?: ExtendedThreadTokenUsage | undefined;
};
type ContextDisplayRootProps = {
    modelContextWindow: number;
    children: ReactNode;
    labels?: Partial<ContextDisplayLabels>;
    usage?: ExtendedThreadTokenUsage | undefined;
    sessionUsage?: ExtendedThreadTokenUsage | undefined;
};
declare function ContextDisplayRoot(props: ContextDisplayRootProps): import("react/jsx-runtime").JSX.Element;
declare function ContextDisplayTrigger({ className, children, ...props }: React.ComponentProps<"button">): import("react/jsx-runtime").JSX.Element;
declare function ContextDisplayContent({ side, className, }: {
    side?: "top" | "bottom" | "left" | "right" | undefined;
    className?: string;
}): import("react/jsx-runtime").JSX.Element;
declare const ContextDisplayRing: FC<PresetProps>;
declare const ContextDisplayBar: FC<PresetProps>;
declare const ContextDisplayText: FC<PresetProps>;
declare const ContextDisplay: {
    Root: typeof ContextDisplayRoot;
    Trigger: typeof ContextDisplayTrigger;
    Content: typeof ContextDisplayContent;
    Ring: typeof ContextDisplayRing;
    Bar: typeof ContextDisplayBar;
    Text: typeof ContextDisplayText;
};
export { ContextDisplay, ContextDisplayRoot, ContextDisplayTrigger, ContextDisplayContent, ContextDisplayRing, ContextDisplayBar, ContextDisplayText, };
```

## assistant-ui/copy-text

Import：`@oworker/open-agent-ui/assistant-ui/copy-text`

```ts
export declare function copyText(text: string): Promise<void>;
```

## assistant-ui/diff-viewer

Import：`@oworker/open-agent-ui/assistant-ui/diff-viewer`

```ts
import { type ComponentProps } from "react";
import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import { type VariantProps } from "class-variance-authority";
type DiffLineType = "add" | "del" | "normal";
interface ParsedLine {
    type: DiffLineType;
    content: string;
    oldLineNumber?: number;
    newLineNumber?: number;
}
interface ParsedFile {
    oldName?: string | undefined;
    newName?: string | undefined;
    lines: ParsedLine[];
    additions: number;
    deletions: number;
}
interface SplitLinePair {
    left: ParsedLine | null;
    right: ParsedLine | null;
}
declare function parsePatch(patch: string): ParsedFile[];
declare function computeDiff(oldContent: string, newContent: string): {
    lines: ParsedLine[];
    additions: number;
    deletions: number;
};
declare const diffViewerVariants: (props?: ({
    variant?: "default" | "ghost" | "muted" | null | undefined;
    size?: "default" | "sm" | "lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare const diffLineVariants: (props?: ({
    type?: "del" | "normal" | "add" | "empty" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare const diffLineTextVariants: (props?: ({
    type?: "del" | "normal" | "add" | "empty" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function DiffViewerFileBadge({ filename }: {
    filename?: string | undefined;
}): import("react/jsx-runtime").JSX.Element | null;
declare function DiffViewerStats({ additions, deletions, }: {
    additions: number;
    deletions: number;
}): import("react/jsx-runtime").JSX.Element;
declare function DiffViewerFile({ className, ...props }: ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function DiffViewerContent({ className, ...props }: ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
interface DiffViewerHeaderProps extends ComponentProps<"div"> {
    oldName?: string | undefined;
    newName?: string | undefined;
    additions?: number;
    deletions?: number;
    showIcon?: boolean;
    showStats?: boolean;
}
declare function DiffViewerHeader({ oldName, newName, additions, deletions, showIcon, showStats, className, ...props }: DiffViewerHeaderProps): import("react/jsx-runtime").JSX.Element | null;
interface DiffViewerLineProps extends ComponentProps<"div"> {
    line: ParsedLine;
    showLineNumbers?: boolean;
}
declare function DiffViewerLine({ line, showLineNumbers, className, ...props }: DiffViewerLineProps): import("react/jsx-runtime").JSX.Element;
interface DiffViewerSplitLineProps extends ComponentProps<"div"> {
    pair: SplitLinePair;
    showLineNumbers?: boolean;
}
declare function DiffViewerSplitLine({ pair, showLineNumbers, className, ...props }: DiffViewerSplitLineProps): import("react/jsx-runtime").JSX.Element;
export type DiffViewerProps = Partial<SyntaxHighlighterProps> & VariantProps<typeof diffViewerVariants> & {
    patch?: string;
    oldFile?: {
        content: string;
        name?: string;
    };
    newFile?: {
        content: string;
        name?: string;
    };
    viewMode?: "split" | "unified";
    showLineNumbers?: boolean;
    showIcon?: boolean;
    showStats?: boolean;
    className?: string;
    contentClassName?: string;
};
declare function DiffViewer({ code, patch, oldFile, newFile, viewMode, showLineNumbers, showIcon, showStats, variant, size, className, contentClassName, }: DiffViewerProps): import("react/jsx-runtime").JSX.Element;
declare namespace DiffViewer {
    var displayName: string;
}
export type { ParsedLine, ParsedFile, SplitLinePair };
export { DiffViewer, DiffViewerFile, DiffViewerHeader, DiffViewerContent, DiffViewerLine, DiffViewerSplitLine, DiffViewerFileBadge, DiffViewerStats, diffViewerVariants, diffLineVariants, diffLineTextVariants, parsePatch, computeDiff, };
```

## assistant-ui/directive-text

Import：`@oworker/open-agent-ui/assistant-ui/directive-text`

```ts
import { type FC } from "react";
import type { TextMessagePartComponent } from "@assistant-ui/react";
import type { Unstable_DirectiveFormatter } from "@assistant-ui/react";
type IconComponent = FC<{
    className?: string;
}>;
export type CreateDirectiveTextOptions = {
    iconMap?: Record<string, IconComponent>;
    fallbackIcon?: IconComponent;
};
export declare function createDirectiveText(formatter: Unstable_DirectiveFormatter, options?: CreateDirectiveTextOptions): TextMessagePartComponent;
export declare const DirectiveText: TextMessagePartComponent;
export {};
```

## assistant-ui/markdown-text

Import：`@oworker/open-agent-ui/assistant-ui/markdown-text`

```ts
export declare const MarkdownText: import("react").MemoExoticComponent<() => import("react/jsx-runtime").JSX.Element>;
export declare const StaticMarkdownText: import("react").MemoExoticComponent<({ text }: {
    readonly text: string;
}) => import("react/jsx-runtime").JSX.Element>;
```

## assistant-ui/model-selector

Import：`@oworker/open-agent-ui/assistant-ui/model-selector`

```ts
import { type ComponentPropsWithoutRef, type ReactNode } from "react";
import { type VariantProps } from "class-variance-authority";
import { PopoverContent, PopoverTrigger } from "../ui/popover.js";
import { CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator } from "../ui/command.js";
export type ModelSelectorEffortOption = {
    id: string;
    name: string;
};
export declare const DEFAULT_EFFORT_OPTIONS: readonly ModelSelectorEffortOption[];
export type ModelOption = {
    id: string;
    name: string;
    description?: string;
    icon?: ReactNode;
    disabled?: boolean;
    keywords?: readonly string[];
    efforts?: boolean | readonly ModelSelectorEffortOption[];
};
export declare function resolveModelEffort(models: readonly ModelOption[], modelId: string | undefined, effort: string | undefined): string | undefined;
export declare function useModelSelectorEfforts(): {
    efforts: readonly ModelSelectorEffortOption[] | undefined;
    effort: string | undefined;
    setEffort: (effort: string) => void;
};
export type ModelSelectorRootProps = {
    models: readonly ModelOption[];
    value?: string;
    defaultValue?: string;
    onValueChange?: (value: string) => void;
    effort?: string;
    defaultEffort?: string;
    onEffortChange?: (effort: string) => void;
    open?: boolean;
    defaultOpen?: boolean;
    onOpenChange?: (open: boolean) => void;
    children: ReactNode;
};
declare function ModelSelectorRoot({ models, value: valueProp, defaultValue, onValueChange, effort: effortProp, defaultEffort, onEffortChange, open: openProp, defaultOpen, onOpenChange, children, }: ModelSelectorRootProps): import("react/jsx-runtime").JSX.Element;
export declare const modelSelectorTriggerVariants: (props?: ({
    variant?: "outline" | "ghost" | "muted" | null | undefined;
    size?: "default" | "sm" | "lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
export type ModelSelectorTriggerProps = ComponentPropsWithoutRef<typeof PopoverTrigger> & VariantProps<typeof modelSelectorTriggerVariants>;
declare function ModelSelectorTrigger({ className, variant, size, children, onKeyDown, ...props }: ModelSelectorTriggerProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorValueProps = {
    placeholder?: ReactNode;
    showEffort?: boolean;
    className?: string;
};
declare function ModelSelectorValue({ placeholder, showEffort, className, }: ModelSelectorValueProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorContentProps = Omit<ComponentPropsWithoutRef<typeof PopoverContent>, "side"> & {
    side?: ComponentPropsWithoutRef<typeof PopoverContent>["side"];
    searchable?: boolean;
    effortLabel?: ReactNode;
};
declare function ModelSelectorFocusAnchor(): import("react/jsx-runtime").JSX.Element;
declare function ModelSelectorContent({ className, align, effortLabel, side, sideOffset, searchable, children, ...props }: ModelSelectorContentProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorSearchProps = ComponentPropsWithoutRef<typeof CommandInput>;
declare function ModelSelectorSearch({ placeholder, ...props }: ModelSelectorSearchProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorListProps = ComponentPropsWithoutRef<typeof CommandList>;
declare function ModelSelectorList({ className, children, ...props }: ModelSelectorListProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorEmptyProps = ComponentPropsWithoutRef<typeof CommandEmpty>;
declare function ModelSelectorEmpty({ children, ...props }: ModelSelectorEmptyProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorGroupProps = ComponentPropsWithoutRef<typeof CommandGroup>;
declare function ModelSelectorGroup(props: ModelSelectorGroupProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorSeparatorProps = ComponentPropsWithoutRef<typeof CommandSeparator>;
declare function ModelSelectorSeparator(props: ModelSelectorSeparatorProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorItemProps = Omit<ComponentPropsWithoutRef<typeof CommandItem>, "value"> & {
    model: ModelOption;
};
declare function ModelSelectorItem({ model, className, children, onSelect, ...props }: ModelSelectorItemProps): import("react/jsx-runtime").JSX.Element;
export type ModelSelectorEffortProps = ComponentPropsWithoutRef<"div"> & {
    label?: ReactNode;
};
declare function ModelSelectorEffort({ label, className, onKeyDown, ...props }: ModelSelectorEffortProps): import("react/jsx-runtime").JSX.Element | null;
export type ModelSelectorProps = Omit<ModelSelectorRootProps, "children"> & VariantProps<typeof modelSelectorTriggerVariants> & {
    searchable?: boolean;
    align?: ModelSelectorContentProps["align"];
    className?: string;
    contentClassName?: string;
    effortLabel?: ReactNode;
    triggerLabel?: string;
    valueClassName?: string;
};
declare const ModelSelectorImpl: ({ searchable, variant, size, align, className, contentClassName, effortLabel, triggerLabel, valueClassName, ...rootProps }: ModelSelectorProps) => import("react/jsx-runtime").JSX.Element;
type ModelSelectorComponent = typeof ModelSelectorImpl & {
    displayName?: string;
    Root: typeof ModelSelectorRoot;
    Trigger: typeof ModelSelectorTrigger;
    Value: typeof ModelSelectorValue;
    Content: typeof ModelSelectorContent;
    Search: typeof ModelSelectorSearch;
    FocusAnchor: typeof ModelSelectorFocusAnchor;
    List: typeof ModelSelectorList;
    Empty: typeof ModelSelectorEmpty;
    Group: typeof ModelSelectorGroup;
    Separator: typeof ModelSelectorSeparator;
    Item: typeof ModelSelectorItem;
    Effort: typeof ModelSelectorEffort;
};
declare const ModelSelector: ModelSelectorComponent;
export { ModelSelector, ModelSelectorRoot, ModelSelectorTrigger, ModelSelectorValue, ModelSelectorContent, ModelSelectorSearch, ModelSelectorFocusAnchor, ModelSelectorList, ModelSelectorEmpty, ModelSelectorGroup, ModelSelectorSeparator, ModelSelectorItem, ModelSelectorEffort, };
```

## assistant-ui/reasoning

Import：`@oworker/open-agent-ui/assistant-ui/reasoning`

```ts
import { type VariantProps } from "class-variance-authority";
import { type ReasoningMessagePartComponent } from "@assistant-ui/react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.js";
declare const reasoningVariants: (props?: ({
    variant?: "outline" | "ghost" | "muted" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
export type ReasoningRootProps = Omit<React.ComponentProps<typeof Collapsible>, "open" | "onOpenChange"> & VariantProps<typeof reasoningVariants> & {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    defaultOpen?: boolean;
    streaming?: boolean;
};
declare function ReasoningRoot({ className, variant, open: controlledOpen, onOpenChange: controlledOnOpenChange, defaultOpen, streaming: _streaming, children, ...props }: ReasoningRootProps): import("react/jsx-runtime").JSX.Element;
declare function ReasoningFade({ side, className, ...props }: React.ComponentProps<"div"> & {
    side?: "top" | "bottom";
}): import("react/jsx-runtime").JSX.Element;
declare function ReasoningTrigger({ active, duration, hideChevron, label, className, ...props }: React.ComponentProps<typeof CollapsibleTrigger> & {
    active?: boolean;
    duration?: number;
    hideChevron?: boolean;
    label?: React.ReactNode;
}): import("react/jsx-runtime").JSX.Element;
declare function ReasoningContent({ className, children, ...props }: React.ComponentProps<typeof CollapsibleContent>): import("react/jsx-runtime").JSX.Element;
declare function ReasoningText({ className, children, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare const Reasoning: ReasoningMessagePartComponent & {
    Root: typeof ReasoningRoot;
    Trigger: typeof ReasoningTrigger;
    Content: typeof ReasoningContent;
    Text: typeof ReasoningText;
    Fade: typeof ReasoningFade;
};
export { Reasoning, ReasoningRoot, ReasoningTrigger, ReasoningContent, ReasoningText, ReasoningFade, reasoningVariants, };
```

## assistant-ui/thread-list

Import：`@oworker/open-agent-ui/assistant-ui/thread-list`

```ts
import { ThreadListPrimitive } from "@assistant-ui/react";
import { type ComponentPropsWithoutRef, type FC } from "react";
export declare const ThreadList: FC;
export declare const ThreadListSearch: import("react").ForwardRefExoticComponent<Omit<Omit<import("react").ClassAttributes<HTMLInputElement> & import("react").InputHTMLAttributes<HTMLInputElement>, "ref">, "value" | "onChange"> & {
    value: string;
    onValueChange: (value: string) => void;
} & import("react").RefAttributes<HTMLInputElement>>;
export declare const ThreadListRoot: FC<ComponentPropsWithoutRef<typeof ThreadListPrimitive.Root>>;
export declare const ThreadListItems: FC<ComponentPropsWithoutRef<"div"> & {
    searchQuery?: string;
}>;
export declare const ThreadListNew: import("react").ForwardRefExoticComponent<Omit<import("react").ClassAttributes<HTMLButtonElement> & import("react").ButtonHTMLAttributes<HTMLButtonElement> & import("class-variance-authority").VariantProps<(props?: ({
    variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | null | undefined;
    size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string> & {
    asChild?: boolean;
}, "ref"> & {
    labelClassName?: string;
} & import("react").RefAttributes<HTMLButtonElement>>;
export declare const ThreadListItem: FC;
```

## assistant-ui/tool-fallback

Import：`@oworker/open-agent-ui/assistant-ui/tool-fallback`

```ts
import { type ToolCallMessagePart, type ToolCallMessagePartProps, type ToolCallMessagePartStatus, type ToolCallMessagePartComponent } from "@assistant-ui/react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.js";
export type ToolFallbackRootProps = Omit<React.ComponentProps<typeof Collapsible>, "open" | "onOpenChange"> & {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    defaultOpen?: boolean;
};
declare function ToolFallbackRoot({ className, open: controlledOpen, onOpenChange: controlledOnOpenChange, defaultOpen, children, ...props }: ToolFallbackRootProps): import("react/jsx-runtime").JSX.Element;
declare function ToolFallbackTrigger({ toolName, status, label: labelProp, className, ...props }: React.ComponentProps<typeof CollapsibleTrigger> & {
    toolName: string;
    status?: ToolCallMessagePartStatus;
    label?: string;
}): import("react/jsx-runtime").JSX.Element;
declare function ToolFallbackContent({ className, children, ...props }: React.ComponentProps<typeof CollapsibleContent>): import("react/jsx-runtime").JSX.Element;
declare function ToolFallbackArgs({ argsText, className, ...props }: React.ComponentProps<"div"> & {
    argsText?: string;
}): import("react/jsx-runtime").JSX.Element | null;
declare function ToolFallbackResult({ result, className, ...props }: React.ComponentProps<"div"> & {
    result?: unknown;
}): import("react/jsx-runtime").JSX.Element | null;
declare function ToolFallbackError({ status, className, ...props }: React.ComponentProps<"div"> & {
    status?: ToolCallMessagePartStatus;
}): import("react/jsx-runtime").JSX.Element | null;
declare function ToolFallbackApproval({ className, addResult, resume, interrupt, approval, respondToApproval, ...props }: React.ComponentProps<"div"> & Partial<Pick<ToolCallMessagePartProps, "addResult" | "resume" | "respondToApproval">> & {
    interrupt?: ToolCallMessagePart["interrupt"];
    approval?: ToolCallMessagePart["approval"];
}): import("react/jsx-runtime").JSX.Element | null;
declare const ToolFallback: ToolCallMessagePartComponent & {
    Root: typeof ToolFallbackRoot;
    Trigger: typeof ToolFallbackTrigger;
    Content: typeof ToolFallbackContent;
    Args: typeof ToolFallbackArgs;
    Result: typeof ToolFallbackResult;
    Error: typeof ToolFallbackError;
    Approval: typeof ToolFallbackApproval;
};
export { ToolFallback, ToolFallbackRoot, ToolFallbackTrigger, ToolFallbackContent, ToolFallbackArgs, ToolFallbackResult, ToolFallbackError, ToolFallbackApproval, };
```

## assistant-ui/tool-group

Import：`@oworker/open-agent-ui/assistant-ui/tool-group`

```ts
import { type VariantProps } from "class-variance-authority";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "../ui/collapsible.js";
declare const toolGroupVariants: (props?: ({
    variant?: "outline" | "ghost" | "muted" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
export type ToolGroupRootProps = Omit<React.ComponentProps<typeof Collapsible>, "open" | "onOpenChange"> & VariantProps<typeof toolGroupVariants> & {
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    defaultOpen?: boolean;
};
declare function ToolGroupRoot({ className, variant, open: controlledOpen, onOpenChange: controlledOnOpenChange, defaultOpen, children, ...props }: ToolGroupRootProps): import("react/jsx-runtime").JSX.Element;
declare function ToolGroupTrigger({ count, active, label: labelProp, className, ...props }: React.ComponentProps<typeof CollapsibleTrigger> & {
    count: number;
    active?: boolean;
    label?: string;
}): import("react/jsx-runtime").JSX.Element;
declare function ToolGroupContent({ className, children, ...props }: React.ComponentProps<typeof CollapsibleContent>): import("react/jsx-runtime").JSX.Element;
export { ToolGroupRoot, ToolGroupTrigger, ToolGroupContent, toolGroupVariants, };
```

## assistant-ui/tooltip-icon-button

Import：`@oworker/open-agent-ui/assistant-ui/tooltip-icon-button`

```ts
import { type ComponentPropsWithRef } from "react";
import { Button } from "../ui/button.js";
export type TooltipIconButtonProps = ComponentPropsWithRef<typeof Button> & {
    tooltip: string;
    side?: "top" | "bottom" | "left" | "right";
};
export declare const TooltipIconButton: import("react").ForwardRefExoticComponent<Omit<TooltipIconButtonProps, "ref"> & import("react").RefAttributes<HTMLButtonElement>>;
```

## assistant-ui/web-preview

Import：`@oworker/open-agent-ui/assistant-ui/web-preview`

```ts
import type { ComponentProps, ReactNode } from "react";
export declare function WebPreview({ children, className, loading, onOpenExternal, onReload, origin, ...props }: Omit<ComponentProps<"div">, "children"> & {
    readonly children: ReactNode;
    readonly loading: boolean;
    readonly onOpenExternal?: () => void;
    readonly onReload?: () => void;
    readonly origin: string;
}): import("react/jsx-runtime").JSX.Element;
```

## ui/accordion

Import：`@oworker/open-agent-ui/ui/accordion`

```ts
import * as React from "react";
import { Accordion as AccordionPrimitive } from "radix-ui";
declare function Accordion({ ...props }: React.ComponentProps<typeof AccordionPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function AccordionItem({ className, ...props }: React.ComponentProps<typeof AccordionPrimitive.Item>): import("react/jsx-runtime").JSX.Element;
declare function AccordionTrigger({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function AccordionContent({ className, children, ...props }: React.ComponentProps<typeof AccordionPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
export { Accordion, AccordionItem, AccordionTrigger, AccordionContent };
```

## ui/alert-dialog

Import：`@oworker/open-agent-ui/ui/alert-dialog`

```ts
import * as React from "react";
import { AlertDialog as AlertDialogPrimitive } from "radix-ui";
import { Button } from "./button.js";
declare function AlertDialog({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogTrigger({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogPortal({ ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Portal>): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogOverlay({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogContent({ className, size, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Content> & {
    size?: "default" | "sm";
}): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogTitle({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Title>): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogDescription({ className, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Description>): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogMedia({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogAction({ className, variant, size, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Action> & Pick<React.ComponentProps<typeof Button>, "variant" | "size">): import("react/jsx-runtime").JSX.Element;
declare function AlertDialogCancel({ className, variant, size, ...props }: React.ComponentProps<typeof AlertDialogPrimitive.Cancel> & Pick<React.ComponentProps<typeof Button>, "variant" | "size">): import("react/jsx-runtime").JSX.Element;
export { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogMedia, AlertDialogOverlay, AlertDialogPortal, AlertDialogTitle, AlertDialogTrigger, };
```

## ui/alert

Import：`@oworker/open-agent-ui/ui/alert`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
declare const alertVariants: (props?: ({
    variant?: "default" | "destructive" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Alert({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof alertVariants>): import("react/jsx-runtime").JSX.Element;
declare function AlertTitle({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AlertDescription({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Alert, AlertTitle, AlertDescription };
```

## ui/aspect-ratio

Import：`@oworker/open-agent-ui/ui/aspect-ratio`

```ts
import { AspectRatio as AspectRatioPrimitive } from "radix-ui";
declare function AspectRatio({ ...props }: React.ComponentProps<typeof AspectRatioPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
export { AspectRatio };
```

## ui/attachment

Import：`@oworker/open-agent-ui/ui/attachment`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Button } from "./button.js";
declare const attachmentVariants: (props?: ({
    size?: "default" | "xs" | "sm" | null | undefined;
    orientation?: "horizontal" | "vertical" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Attachment({ className, state, size, orientation, ...props }: React.ComponentProps<"div"> & VariantProps<typeof attachmentVariants> & {
    state?: "idle" | "uploading" | "processing" | "error" | "done";
}): import("react/jsx-runtime").JSX.Element;
declare const attachmentMediaVariants: (props?: ({
    variant?: "icon" | "image" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function AttachmentMedia({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof attachmentMediaVariants>): import("react/jsx-runtime").JSX.Element;
declare function AttachmentContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AttachmentTitle({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function AttachmentDescription({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function AttachmentActions({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AttachmentAction({ className, variant, size, ...props }: React.ComponentProps<typeof Button>): import("react/jsx-runtime").JSX.Element;
declare function AttachmentTrigger({ className, asChild, type, ...props }: React.ComponentProps<"button"> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function AttachmentGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Attachment, AttachmentGroup, AttachmentMedia, AttachmentContent, AttachmentTitle, AttachmentDescription, AttachmentActions, AttachmentAction, AttachmentTrigger, };
```

## ui/avatar

Import：`@oworker/open-agent-ui/ui/avatar`

```ts
import * as React from "react";
import { Avatar as AvatarPrimitive } from "radix-ui";
declare function Avatar({ className, size, ...props }: React.ComponentProps<typeof AvatarPrimitive.Root> & {
    size?: "default" | "sm" | "lg";
}): import("react/jsx-runtime").JSX.Element;
declare function AvatarImage({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Image>): import("react/jsx-runtime").JSX.Element;
declare function AvatarFallback({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Fallback>): import("react/jsx-runtime").JSX.Element;
declare function AvatarBadge({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function AvatarGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function AvatarGroupCount({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Avatar, AvatarImage, AvatarFallback, AvatarBadge, AvatarGroup, AvatarGroupCount, };
```

## ui/badge

Import：`@oworker/open-agent-ui/ui/badge`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
declare const badgeVariants: (props?: ({
    variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Badge({ className, variant, asChild, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
export { Badge, badgeVariants };
```

## ui/breadcrumb

Import：`@oworker/open-agent-ui/ui/breadcrumb`

```ts
import * as React from "react";
declare function Breadcrumb({ ...props }: React.ComponentProps<"nav">): import("react/jsx-runtime").JSX.Element;
declare function BreadcrumbList({ className, ...props }: React.ComponentProps<"ol">): import("react/jsx-runtime").JSX.Element;
declare function BreadcrumbItem({ className, ...props }: React.ComponentProps<"li">): import("react/jsx-runtime").JSX.Element;
declare function BreadcrumbLink({ asChild, className, ...props }: React.ComponentProps<"a"> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function BreadcrumbPage({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function BreadcrumbSeparator({ children, className, ...props }: React.ComponentProps<"li">): import("react/jsx-runtime").JSX.Element;
declare function BreadcrumbEllipsis({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
export { Breadcrumb, BreadcrumbList, BreadcrumbItem, BreadcrumbLink, BreadcrumbPage, BreadcrumbSeparator, BreadcrumbEllipsis, };
```

## ui/bubble

Import：`@oworker/open-agent-ui/ui/bubble`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
declare function BubbleGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare const bubbleVariants: (props?: ({
    variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "muted" | "tinted" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Bubble({ variant, align, className, ...props }: React.ComponentProps<"div"> & VariantProps<typeof bubbleVariants> & {
    align?: "start" | "end";
}): import("react/jsx-runtime").JSX.Element;
declare function BubbleContent({ asChild, className, ...props }: React.ComponentProps<"div"> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function BubbleReactions({ side, align, className, ...props }: React.ComponentProps<"div"> & {
    align?: "start" | "end";
    side?: "top" | "bottom";
}): import("react/jsx-runtime").JSX.Element;
export { BubbleGroup, Bubble, BubbleContent, BubbleReactions };
```

## ui/button-group

Import：`@oworker/open-agent-ui/ui/button-group`

```ts
import { type VariantProps } from "class-variance-authority";
import { Separator } from "./separator.js";
declare const buttonGroupVariants: (props?: ({
    orientation?: "horizontal" | "vertical" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function ButtonGroup({ className, orientation, ...props }: React.ComponentProps<"div"> & VariantProps<typeof buttonGroupVariants>): import("react/jsx-runtime").JSX.Element;
declare function ButtonGroupText({ className, asChild, ...props }: React.ComponentProps<"div"> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function ButtonGroupSeparator({ className, orientation, ...props }: React.ComponentProps<typeof Separator>): import("react/jsx-runtime").JSX.Element;
export { ButtonGroup, ButtonGroupSeparator, ButtonGroupText, buttonGroupVariants };
```

## ui/button

Import：`@oworker/open-agent-ui/ui/button`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
declare const buttonVariants: (props?: ({
    variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | null | undefined;
    size?: "default" | "xs" | "sm" | "lg" | "icon" | "icon-xs" | "icon-sm" | "icon-lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Button({ className, variant, size, asChild, ...props }: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
export { Button, buttonVariants };
```

## ui/calendar

Import：`@oworker/open-agent-ui/ui/calendar`

```ts
import * as React from "react";
import { DayPicker, type DayButton } from "react-day-picker";
import { Button } from "./button.js";
declare function Calendar({ className, classNames, showOutsideDays, captionLayout, buttonVariant, formatters, components, ...props }: React.ComponentProps<typeof DayPicker> & {
    buttonVariant?: React.ComponentProps<typeof Button>["variant"];
}): import("react/jsx-runtime").JSX.Element;
declare function CalendarDayButton({ className, day, modifiers, ...props }: React.ComponentProps<typeof DayButton>): import("react/jsx-runtime").JSX.Element;
export { Calendar, CalendarDayButton };
```

## ui/card

Import：`@oworker/open-agent-ui/ui/card`

```ts
import * as React from "react";
declare function Card({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CardHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CardTitle({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CardDescription({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CardAction({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CardContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CardFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent, };
```

## ui/carousel

Import：`@oworker/open-agent-ui/ui/carousel`

```ts
import * as React from "react";
import useEmblaCarousel, { type UseEmblaCarouselType } from "embla-carousel-react";
import { Button } from "./button.js";
type CarouselApi = UseEmblaCarouselType[1];
type UseCarouselParameters = Parameters<typeof useEmblaCarousel>;
type CarouselOptions = UseCarouselParameters[0];
type CarouselPlugin = UseCarouselParameters[1];
type CarouselProps = {
    opts?: CarouselOptions;
    plugins?: CarouselPlugin;
    orientation?: "horizontal" | "vertical";
    setApi?: (api: CarouselApi) => void;
};
declare function Carousel({ orientation, opts, setApi, plugins, className, children, ...props }: React.ComponentProps<"div"> & CarouselProps): import("react/jsx-runtime").JSX.Element;
declare function CarouselContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CarouselItem({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function CarouselPrevious({ className, variant, size, ...props }: React.ComponentProps<typeof Button>): import("react/jsx-runtime").JSX.Element;
declare function CarouselNext({ className, variant, size, ...props }: React.ComponentProps<typeof Button>): import("react/jsx-runtime").JSX.Element;
export { type CarouselApi, Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext, };
```

## ui/chart

Import：`@oworker/open-agent-ui/ui/chart`

```ts
import * as React from "react";
import * as RechartsPrimitive from "recharts";
import type { TooltipValueType } from "recharts";
declare const THEMES: {
    readonly light: "";
    readonly dark: ".dark";
};
type TooltipNameType = number | string;
export type ChartConfig = Record<string, {
    label?: React.ReactNode;
    icon?: React.ComponentType;
} & ({
    color?: string;
    theme?: never;
} | {
    color?: never;
    theme: Record<keyof typeof THEMES, string>;
})>;
declare function ChartContainer({ id, className, children, config, initialDimension, ...props }: React.ComponentProps<"div"> & {
    config: ChartConfig;
    children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"];
    initialDimension?: {
        width: number;
        height: number;
    };
}): import("react/jsx-runtime").JSX.Element;
declare const ChartStyle: ({ id, config }: {
    id: string;
    config: ChartConfig;
}) => import("react/jsx-runtime").JSX.Element | null;
declare const ChartTooltip: typeof RechartsPrimitive.Tooltip;
declare function ChartTooltipContent({ active, payload, className, indicator, hideLabel, hideIndicator, label, labelFormatter, labelClassName, formatter, color, nameKey, labelKey, }: React.ComponentProps<typeof RechartsPrimitive.Tooltip> & React.ComponentProps<"div"> & {
    hideLabel?: boolean;
    hideIndicator?: boolean;
    indicator?: "line" | "dot" | "dashed";
    nameKey?: string;
    labelKey?: string;
} & Omit<RechartsPrimitive.DefaultTooltipContentProps<TooltipValueType, TooltipNameType>, "accessibilityLayer">): import("react/jsx-runtime").JSX.Element | null;
declare const ChartLegend: React.MemoExoticComponent<(outsideProps: RechartsPrimitive.LegendProps) => React.ReactPortal | null>;
declare function ChartLegendContent({ className, hideIcon, payload, verticalAlign, nameKey, }: React.ComponentProps<"div"> & {
    hideIcon?: boolean;
    nameKey?: string;
} & RechartsPrimitive.DefaultLegendContentProps): import("react/jsx-runtime").JSX.Element | null;
export { ChartContainer, ChartTooltip, ChartTooltipContent, ChartLegend, ChartLegendContent, ChartStyle, };
```

## ui/checkbox

Import：`@oworker/open-agent-ui/ui/checkbox`

```ts
import * as React from "react";
import { Checkbox as CheckboxPrimitive } from "radix-ui";
declare function Checkbox({ className, ...props }: React.ComponentProps<typeof CheckboxPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
export { Checkbox };
```

## ui/collapsible

Import：`@oworker/open-agent-ui/ui/collapsible`

```ts
import { Collapsible as CollapsiblePrimitive } from "radix-ui";
declare function Collapsible({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function CollapsibleTrigger({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleTrigger>): import("react/jsx-runtime").JSX.Element;
declare function CollapsibleContent({ ...props }: React.ComponentProps<typeof CollapsiblePrimitive.CollapsibleContent>): import("react/jsx-runtime").JSX.Element;
export { Collapsible, CollapsibleTrigger, CollapsibleContent };
```

## ui/combobox

Import：`@oworker/open-agent-ui/ui/combobox`

```ts
import * as React from "react";
import { Combobox as ComboboxPrimitive } from "@base-ui/react";
declare const Combobox: typeof ComboboxPrimitive.Root;
declare function ComboboxValue({ ...props }: ComboboxPrimitive.Value.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxTrigger({ className, children, ...props }: ComboboxPrimitive.Trigger.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxInput({ className, children, disabled, showTrigger, showClear, ...props }: ComboboxPrimitive.Input.Props & {
    showTrigger?: boolean;
    showClear?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function ComboboxContent({ className, side, sideOffset, align, alignOffset, anchor, ...props }: ComboboxPrimitive.Popup.Props & Pick<ComboboxPrimitive.Positioner.Props, "side" | "align" | "sideOffset" | "alignOffset" | "anchor">): import("react/jsx-runtime").JSX.Element;
declare function ComboboxList({ className, ...props }: ComboboxPrimitive.List.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxItem({ className, children, ...props }: ComboboxPrimitive.Item.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxGroup({ className, ...props }: ComboboxPrimitive.Group.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxLabel({ className, ...props }: ComboboxPrimitive.GroupLabel.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxCollection({ ...props }: ComboboxPrimitive.Collection.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxEmpty({ className, ...props }: ComboboxPrimitive.Empty.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxSeparator({ className, ...props }: ComboboxPrimitive.Separator.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxChips({ className, ...props }: React.ComponentPropsWithRef<typeof ComboboxPrimitive.Chips> & ComboboxPrimitive.Chips.Props): import("react/jsx-runtime").JSX.Element;
declare function ComboboxChip({ className, children, showRemove, ...props }: ComboboxPrimitive.Chip.Props & {
    showRemove?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function ComboboxChipsInput({ className, children, ...props }: ComboboxPrimitive.Input.Props): import("react/jsx-runtime").JSX.Element;
declare function useComboboxAnchor(): React.RefObject<HTMLDivElement | null>;
export { Combobox, ComboboxInput, ComboboxContent, ComboboxList, ComboboxItem, ComboboxGroup, ComboboxLabel, ComboboxCollection, ComboboxEmpty, ComboboxSeparator, ComboboxChips, ComboboxChip, ComboboxChipsInput, ComboboxTrigger, ComboboxValue, useComboboxAnchor, };
```

## ui/command

Import：`@oworker/open-agent-ui/ui/command`

```ts
import * as React from "react";
import { Command as CommandPrimitive } from "cmdk";
import { Dialog } from "./dialog.js";
declare function Command({ className, ...props }: React.ComponentProps<typeof CommandPrimitive>): import("react/jsx-runtime").JSX.Element;
declare function CommandDialog({ title, description, children, className, showCloseButton, ...props }: React.ComponentProps<typeof Dialog> & {
    title?: string;
    description?: string;
    className?: string;
    showCloseButton?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function CommandInput({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Input>): import("react/jsx-runtime").JSX.Element;
declare function CommandList({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.List>): import("react/jsx-runtime").JSX.Element;
declare function CommandEmpty({ ...props }: React.ComponentProps<typeof CommandPrimitive.Empty>): import("react/jsx-runtime").JSX.Element;
declare function CommandGroup({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Group>): import("react/jsx-runtime").JSX.Element;
declare function CommandSeparator({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Separator>): import("react/jsx-runtime").JSX.Element;
declare function CommandItem({ className, ...props }: React.ComponentProps<typeof CommandPrimitive.Item>): import("react/jsx-runtime").JSX.Element;
declare function CommandShortcut({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
export { Command, CommandDialog, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem, CommandShortcut, CommandSeparator, };
```

## ui/context-menu

Import：`@oworker/open-agent-ui/ui/context-menu`

```ts
import * as React from "react";
import { ContextMenu as ContextMenuPrimitive } from "radix-ui";
declare function ContextMenu({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuTrigger({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuGroup({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Group>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuPortal({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Portal>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuSub({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Sub>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuRadioGroup({ ...props }: React.ComponentProps<typeof ContextMenuPrimitive.RadioGroup>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuSubTrigger({ className, inset, children, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.SubTrigger> & {
    inset?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuSubContent({ className, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.SubContent>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuContent({ className, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuItem({ className, inset, variant, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Item> & {
    inset?: boolean;
    variant?: "default" | "destructive";
}): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuCheckboxItem({ className, children, checked, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.CheckboxItem>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.RadioItem>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuLabel({ className, inset, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Label> & {
    inset?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuSeparator({ className, ...props }: React.ComponentProps<typeof ContextMenuPrimitive.Separator>): import("react/jsx-runtime").JSX.Element;
declare function ContextMenuShortcut({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
export { ContextMenu, ContextMenuTrigger, ContextMenuContent, ContextMenuItem, ContextMenuCheckboxItem, ContextMenuRadioItem, ContextMenuLabel, ContextMenuSeparator, ContextMenuShortcut, ContextMenuGroup, ContextMenuPortal, ContextMenuSub, ContextMenuSubContent, ContextMenuSubTrigger, ContextMenuRadioGroup, };
```

## ui/dialog

Import：`@oworker/open-agent-ui/ui/dialog`

```ts
import * as React from "react";
import { Dialog as DialogPrimitive } from "radix-ui";
declare function Dialog({ ...props }: React.ComponentProps<typeof DialogPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function DialogTrigger({ ...props }: React.ComponentProps<typeof DialogPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function DialogPortal({ ...props }: React.ComponentProps<typeof DialogPrimitive.Portal>): import("react/jsx-runtime").JSX.Element;
declare function DialogClose({ ...props }: React.ComponentProps<typeof DialogPrimitive.Close>): import("react/jsx-runtime").JSX.Element;
declare function DialogOverlay({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Overlay>): import("react/jsx-runtime").JSX.Element;
declare function DialogContent({ className, children, showCloseButton, ...props }: React.ComponentProps<typeof DialogPrimitive.Content> & {
    showCloseButton?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function DialogHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function DialogFooter({ className, showCloseButton, children, ...props }: React.ComponentProps<"div"> & {
    showCloseButton?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>): import("react/jsx-runtime").JSX.Element;
declare function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>): import("react/jsx-runtime").JSX.Element;
export { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger, };
```

## ui/diff-viewer

Import：`@oworker/open-agent-ui/ui/diff-viewer`

```ts
import { type ComponentProps } from "react";
import type { SyntaxHighlighterProps } from "@assistant-ui/react-markdown";
import { type VariantProps } from "class-variance-authority";
type DiffLineType = "add" | "del" | "normal";
interface ParsedLine {
    type: DiffLineType;
    content: string;
    oldLineNumber?: number;
    newLineNumber?: number;
}
interface ParsedFile {
    oldName?: string | undefined;
    newName?: string | undefined;
    lines: ParsedLine[];
    additions: number;
    deletions: number;
}
interface SplitLinePair {
    left: ParsedLine | null;
    right: ParsedLine | null;
}
declare function parsePatch(patch: string): ParsedFile[];
declare function computeDiff(oldContent: string, newContent: string): {
    lines: ParsedLine[];
    additions: number;
    deletions: number;
};
declare const diffViewerVariants: (props?: ({
    variant?: "default" | "ghost" | "muted" | null | undefined;
    size?: "default" | "sm" | "lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare const diffLineVariants: (props?: ({
    type?: "del" | "normal" | "add" | "empty" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare const diffLineTextVariants: (props?: ({
    type?: "del" | "normal" | "add" | "empty" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function DiffViewerFileBadge({ filename }: {
    filename?: string | undefined;
}): import("react/jsx-runtime").JSX.Element | null;
declare function DiffViewerStats({ additions, deletions, }: {
    additions: number;
    deletions: number;
}): import("react/jsx-runtime").JSX.Element;
declare function DiffViewerFile({ className, ...props }: ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function DiffViewerContent({ className, ...props }: ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
interface DiffViewerHeaderProps extends ComponentProps<"div"> {
    oldName?: string | undefined;
    newName?: string | undefined;
    additions?: number;
    deletions?: number;
    showIcon?: boolean;
    showStats?: boolean;
}
declare function DiffViewerHeader({ oldName, newName, additions, deletions, showIcon, showStats, className, ...props }: DiffViewerHeaderProps): import("react/jsx-runtime").JSX.Element | null;
interface DiffViewerLineProps extends ComponentProps<"div"> {
    line: ParsedLine;
    showLineNumbers?: boolean;
}
declare function DiffViewerLine({ line, showLineNumbers, className, ...props }: DiffViewerLineProps): import("react/jsx-runtime").JSX.Element;
interface DiffViewerSplitLineProps extends ComponentProps<"div"> {
    pair: SplitLinePair;
    showLineNumbers?: boolean;
}
declare function DiffViewerSplitLine({ pair, showLineNumbers, className, ...props }: DiffViewerSplitLineProps): import("react/jsx-runtime").JSX.Element;
export type DiffViewerProps = Partial<SyntaxHighlighterProps> & VariantProps<typeof diffViewerVariants> & {
    patch?: string;
    oldFile?: {
        content: string;
        name?: string;
    };
    newFile?: {
        content: string;
        name?: string;
    };
    viewMode?: "split" | "unified";
    showLineNumbers?: boolean;
    showIcon?: boolean;
    showStats?: boolean;
    className?: string;
};
declare function DiffViewer({ code, patch, oldFile, newFile, viewMode, showLineNumbers, showIcon, showStats, variant, size, className, }: DiffViewerProps): import("react/jsx-runtime").JSX.Element;
declare namespace DiffViewer {
    var displayName: string;
}
export type { ParsedLine, ParsedFile, SplitLinePair };
export { DiffViewer, DiffViewerFile, DiffViewerHeader, DiffViewerContent, DiffViewerLine, DiffViewerSplitLine, DiffViewerFileBadge, DiffViewerStats, diffViewerVariants, diffLineVariants, diffLineTextVariants, parsePatch, computeDiff, };
```

## ui/direction

Import：`@oworker/open-agent-ui/ui/direction`

```ts
import * as React from "react";
import { Direction } from "radix-ui";
declare function DirectionProvider({ dir, direction, children, }: React.ComponentProps<typeof Direction.DirectionProvider> & {
    direction?: React.ComponentProps<typeof Direction.DirectionProvider>["dir"];
}): import("react/jsx-runtime").JSX.Element;
declare const useDirection: typeof Direction.useDirection;
export { DirectionProvider, useDirection };
```

## ui/drawer

Import：`@oworker/open-agent-ui/ui/drawer`

```ts
import * as React from "react";
import { Drawer as DrawerPrimitive } from "vaul";
declare function Drawer({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function DrawerTrigger({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function DrawerPortal({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Portal>): import("react/jsx-runtime").JSX.Element;
declare function DrawerClose({ ...props }: React.ComponentProps<typeof DrawerPrimitive.Close>): import("react/jsx-runtime").JSX.Element;
declare function DrawerOverlay({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Overlay>): import("react/jsx-runtime").JSX.Element;
declare function DrawerContent({ className, children, ...props }: React.ComponentProps<typeof DrawerPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function DrawerHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function DrawerFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function DrawerTitle({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Title>): import("react/jsx-runtime").JSX.Element;
declare function DrawerDescription({ className, ...props }: React.ComponentProps<typeof DrawerPrimitive.Description>): import("react/jsx-runtime").JSX.Element;
export { Drawer, DrawerPortal, DrawerOverlay, DrawerTrigger, DrawerClose, DrawerContent, DrawerHeader, DrawerFooter, DrawerTitle, DrawerDescription, };
```

## ui/dropdown-menu

Import：`@oworker/open-agent-ui/ui/dropdown-menu`

```ts
import * as React from "react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
declare function DropdownMenu({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuPortal({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuTrigger({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuContent({ className, sideOffset, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuGroup({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Group>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuItem({ className, inset, variant, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
    inset?: boolean;
    variant?: "default" | "destructive";
}): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuCheckboxItem({ className, children, checked, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuRadioGroup({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuLabel({ className, inset, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
    inset?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuShortcut({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuSub({ ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuSubTrigger({ className, inset, children, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
    inset?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function DropdownMenuSubContent({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>): import("react/jsx-runtime").JSX.Element;
export { DropdownMenu, DropdownMenuPortal, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuItem, DropdownMenuCheckboxItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuSub, DropdownMenuSubTrigger, DropdownMenuSubContent, };
```

## ui/empty

Import：`@oworker/open-agent-ui/ui/empty`

```ts
import { type VariantProps } from "class-variance-authority";
declare function Empty({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function EmptyHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare const emptyMediaVariants: (props?: ({
    variant?: "default" | "icon" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function EmptyMedia({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof emptyMediaVariants>): import("react/jsx-runtime").JSX.Element;
declare function EmptyTitle({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function EmptyDescription({ className, ...props }: React.ComponentProps<"p">): import("react/jsx-runtime").JSX.Element;
declare function EmptyContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Empty, EmptyHeader, EmptyTitle, EmptyDescription, EmptyContent, EmptyMedia, };
```

## ui/field

Import：`@oworker/open-agent-ui/ui/field`

```ts
import { type VariantProps } from "class-variance-authority";
import { Label } from "./label.js";
declare function FieldSet({ className, ...props }: React.ComponentProps<"fieldset">): import("react/jsx-runtime").JSX.Element;
declare function FieldLegend({ className, variant, ...props }: React.ComponentProps<"legend"> & {
    variant?: "legend" | "label";
}): import("react/jsx-runtime").JSX.Element;
declare function FieldGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare const fieldVariants: (props?: ({
    orientation?: "horizontal" | "vertical" | "responsive" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Field({ className, orientation, ...props }: React.ComponentProps<"div"> & VariantProps<typeof fieldVariants>): import("react/jsx-runtime").JSX.Element;
declare function FieldContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function FieldLabel({ className, ...props }: React.ComponentProps<typeof Label>): import("react/jsx-runtime").JSX.Element;
declare function FieldTitle({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function FieldDescription({ className, ...props }: React.ComponentProps<"p">): import("react/jsx-runtime").JSX.Element;
declare function FieldSeparator({ children, className, ...props }: React.ComponentProps<"div"> & {
    children?: React.ReactNode;
}): import("react/jsx-runtime").JSX.Element;
declare function FieldError({ className, children, errors, ...props }: React.ComponentProps<"div"> & {
    errors?: Array<{
        message?: string;
    } | undefined>;
}): import("react/jsx-runtime").JSX.Element | null;
export { Field, FieldLabel, FieldDescription, FieldError, FieldGroup, FieldLegend, FieldSeparator, FieldSet, FieldContent, FieldTitle, };
```

## ui/form

Import：`@oworker/open-agent-ui/ui/form`

```ts
import * as React from "react";
import type { Label as LabelPrimitive } from "radix-ui";
import { Slot } from "radix-ui";
import { type ControllerProps, type FieldPath, type FieldValues } from "react-hook-form";
declare const Form: <TFieldValues extends FieldValues, TContext = any, TTransformedValues = TFieldValues>({ children, watch, getValues, getFieldState, setError, clearErrors, setValue, setValues, trigger, formState, resetField, reset, resetDefaultValues, handleSubmit, unregister, control, register, setFocus, subscribe, }: import("react-hook-form").FormProviderProps<TFieldValues, TContext, TTransformedValues>) => React.JSX.Element;
declare const FormField: <TFieldValues extends FieldValues = FieldValues, TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>>({ ...props }: ControllerProps<TFieldValues, TName>) => import("react/jsx-runtime").JSX.Element;
declare const useFormField: () => {
    invalid: boolean;
    isDirty: boolean;
    isTouched: boolean;
    isValidating: boolean;
    error?: import("react-hook-form").FieldError;
    id: string;
    name: string;
    formItemId: string;
    formDescriptionId: string;
    formMessageId: string;
};
declare function FormItem({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function FormLabel({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function FormControl({ ...props }: React.ComponentProps<typeof Slot.Root>): import("react/jsx-runtime").JSX.Element;
declare function FormDescription({ className, ...props }: React.ComponentProps<"p">): import("react/jsx-runtime").JSX.Element;
declare function FormMessage({ className, ...props }: React.ComponentProps<"p">): import("react/jsx-runtime").JSX.Element | null;
export { useFormField, Form, FormItem, FormLabel, FormControl, FormDescription, FormMessage, FormField, };
```

## ui/hover-card

Import：`@oworker/open-agent-ui/ui/hover-card`

```ts
import * as React from "react";
import { HoverCard as HoverCardPrimitive } from "radix-ui";
declare function HoverCard({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function HoverCardTrigger({ ...props }: React.ComponentProps<typeof HoverCardPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function HoverCardContent({ className, align, sideOffset, ...props }: React.ComponentProps<typeof HoverCardPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
export { HoverCard, HoverCardTrigger, HoverCardContent };
```

## ui/input-group

Import：`@oworker/open-agent-ui/ui/input-group`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Button } from "./button.js";
declare function InputGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare const inputGroupAddonVariants: (props?: ({
    align?: "inline-start" | "inline-end" | "block-start" | "block-end" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function InputGroupAddon({ className, align, ...props }: React.ComponentProps<"div"> & VariantProps<typeof inputGroupAddonVariants>): import("react/jsx-runtime").JSX.Element;
declare const inputGroupButtonVariants: (props?: ({
    size?: "xs" | "sm" | "icon-xs" | "icon-sm" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function InputGroupButton({ className, type, variant, size, ...props }: Omit<React.ComponentProps<typeof Button>, "size"> & VariantProps<typeof inputGroupButtonVariants>): import("react/jsx-runtime").JSX.Element;
declare function InputGroupText({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function InputGroupInput({ className, ...props }: React.ComponentProps<"input">): import("react/jsx-runtime").JSX.Element;
declare function InputGroupTextarea({ className, ...props }: React.ComponentProps<"textarea">): import("react/jsx-runtime").JSX.Element;
export { InputGroup, InputGroupAddon, InputGroupButton, InputGroupText, InputGroupInput, InputGroupTextarea, };
```

## ui/input-otp

Import：`@oworker/open-agent-ui/ui/input-otp`

```ts
import * as React from "react";
import { OTPInput } from "input-otp";
declare function InputOTP({ className, containerClassName, ...props }: React.ComponentProps<typeof OTPInput> & {
    containerClassName?: string;
}): import("react/jsx-runtime").JSX.Element;
declare function InputOTPGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function InputOTPSlot({ index, className, ...props }: React.ComponentProps<"div"> & {
    index: number;
}): import("react/jsx-runtime").JSX.Element;
declare function InputOTPSeparator({ ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { InputOTP, InputOTPGroup, InputOTPSlot, InputOTPSeparator };
```

## ui/input

Import：`@oworker/open-agent-ui/ui/input`

```ts
import * as React from "react";
declare function Input({ className, type, ...props }: React.ComponentProps<"input">): import("react/jsx-runtime").JSX.Element;
export { Input };
```

## ui/item

Import：`@oworker/open-agent-ui/ui/item`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Separator } from "./separator.js";
declare function ItemGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function ItemSeparator({ className, ...props }: React.ComponentProps<typeof Separator>): import("react/jsx-runtime").JSX.Element;
declare const itemVariants: (props?: ({
    variant?: "default" | "outline" | "muted" | null | undefined;
    size?: "default" | "sm" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Item({ className, variant, size, asChild, ...props }: React.ComponentProps<"div"> & VariantProps<typeof itemVariants> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare const itemMediaVariants: (props?: ({
    variant?: "default" | "icon" | "image" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function ItemMedia({ className, variant, ...props }: React.ComponentProps<"div"> & VariantProps<typeof itemMediaVariants>): import("react/jsx-runtime").JSX.Element;
declare function ItemContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function ItemTitle({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function ItemDescription({ className, ...props }: React.ComponentProps<"p">): import("react/jsx-runtime").JSX.Element;
declare function ItemActions({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function ItemHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function ItemFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Item, ItemMedia, ItemContent, ItemActions, ItemGroup, ItemSeparator, ItemTitle, ItemDescription, ItemHeader, ItemFooter, };
```

## ui/kbd

Import：`@oworker/open-agent-ui/ui/kbd`

```ts
declare function Kbd({ className, ...props }: React.ComponentProps<"kbd">): import("react/jsx-runtime").JSX.Element;
declare function KbdGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Kbd, KbdGroup };
```

## ui/label

Import：`@oworker/open-agent-ui/ui/label`

```ts
import * as React from "react";
import { Label as LabelPrimitive } from "radix-ui";
declare function Label({ className, ...props }: React.ComponentProps<typeof LabelPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
export { Label };
```

## ui/marker

Import：`@oworker/open-agent-ui/ui/marker`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
declare const markerVariants: (props?: ({
    variant?: "default" | "separator" | "border" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Marker({ className, variant, asChild, ...props }: React.ComponentProps<"div"> & VariantProps<typeof markerVariants> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function MarkerIcon({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function MarkerContent({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
export { Marker, MarkerIcon, MarkerContent, markerVariants };
```

## ui/menubar

Import：`@oworker/open-agent-ui/ui/menubar`

```ts
import * as React from "react";
import { Menubar as MenubarPrimitive } from "radix-ui";
declare function Menubar({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function MenubarMenu({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Menu>): import("react/jsx-runtime").JSX.Element;
declare function MenubarGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Group>): import("react/jsx-runtime").JSX.Element;
declare function MenubarPortal({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Portal>): import("react/jsx-runtime").JSX.Element;
declare function MenubarRadioGroup({ ...props }: React.ComponentProps<typeof MenubarPrimitive.RadioGroup>): import("react/jsx-runtime").JSX.Element;
declare function MenubarTrigger({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function MenubarContent({ className, align, alignOffset, sideOffset, ...props }: React.ComponentProps<typeof MenubarPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function MenubarItem({ className, inset, variant, ...props }: React.ComponentProps<typeof MenubarPrimitive.Item> & {
    inset?: boolean;
    variant?: "default" | "destructive";
}): import("react/jsx-runtime").JSX.Element;
declare function MenubarCheckboxItem({ className, children, checked, ...props }: React.ComponentProps<typeof MenubarPrimitive.CheckboxItem>): import("react/jsx-runtime").JSX.Element;
declare function MenubarRadioItem({ className, children, ...props }: React.ComponentProps<typeof MenubarPrimitive.RadioItem>): import("react/jsx-runtime").JSX.Element;
declare function MenubarLabel({ className, inset, ...props }: React.ComponentProps<typeof MenubarPrimitive.Label> & {
    inset?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function MenubarSeparator({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.Separator>): import("react/jsx-runtime").JSX.Element;
declare function MenubarShortcut({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function MenubarSub({ ...props }: React.ComponentProps<typeof MenubarPrimitive.Sub>): import("react/jsx-runtime").JSX.Element;
declare function MenubarSubTrigger({ className, inset, children, ...props }: React.ComponentProps<typeof MenubarPrimitive.SubTrigger> & {
    inset?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function MenubarSubContent({ className, ...props }: React.ComponentProps<typeof MenubarPrimitive.SubContent>): import("react/jsx-runtime").JSX.Element;
export { Menubar, MenubarPortal, MenubarMenu, MenubarTrigger, MenubarContent, MenubarGroup, MenubarSeparator, MenubarLabel, MenubarItem, MenubarShortcut, MenubarCheckboxItem, MenubarRadioGroup, MenubarRadioItem, MenubarSub, MenubarSubTrigger, MenubarSubContent, };
```

## ui/message-scroller

Import：`@oworker/open-agent-ui/ui/message-scroller`

```ts
import * as React from "react";
import { MessageScroller as MessageScrollerPrimitive, useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility } from "@shadcn/react/message-scroller";
import { Button } from "./button.js";
declare function MessageScrollerProvider(props: React.ComponentProps<typeof MessageScrollerPrimitive.Provider>): import("react/jsx-runtime").JSX.Element;
declare function MessageScroller({ className, ...props }: React.ComponentProps<typeof MessageScrollerPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function MessageScrollerViewport({ className, ...props }: React.ComponentProps<typeof MessageScrollerPrimitive.Viewport>): import("react/jsx-runtime").JSX.Element;
declare function MessageScrollerContent({ className, ...props }: React.ComponentProps<typeof MessageScrollerPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function MessageScrollerItem({ className, scrollAnchor, ...props }: React.ComponentProps<typeof MessageScrollerPrimitive.Item>): import("react/jsx-runtime").JSX.Element;
declare function MessageScrollerButton({ direction, className, children, render, variant, size, ...props }: React.ComponentProps<typeof MessageScrollerPrimitive.Button> & Pick<React.ComponentProps<typeof Button>, "variant" | "size">): import("react/jsx-runtime").JSX.Element;
export { MessageScrollerProvider, MessageScroller, MessageScrollerViewport, MessageScrollerContent, MessageScrollerItem, MessageScrollerButton, useMessageScroller, useMessageScrollerScrollable, useMessageScrollerVisibility, };
```

## ui/message

Import：`@oworker/open-agent-ui/ui/message`

```ts
import * as React from "react";
declare function MessageGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function Message({ className, align, ...props }: React.ComponentProps<"div"> & {
    align?: "start" | "end";
}): import("react/jsx-runtime").JSX.Element;
declare function MessageAvatar({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function MessageContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function MessageHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function MessageFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { MessageGroup, Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader, };
```

## ui/native-select

Import：`@oworker/open-agent-ui/ui/native-select`

```ts
import * as React from "react";
declare function NativeSelect({ className, size, ...props }: Omit<React.ComponentProps<"select">, "size"> & {
    size?: "sm" | "default";
}): import("react/jsx-runtime").JSX.Element;
declare function NativeSelectOption({ className, ...props }: React.ComponentProps<"option">): import("react/jsx-runtime").JSX.Element;
declare function NativeSelectOptGroup({ className, ...props }: React.ComponentProps<"optgroup">): import("react/jsx-runtime").JSX.Element;
export { NativeSelect, NativeSelectOptGroup, NativeSelectOption };
```

## ui/navigation-menu

Import：`@oworker/open-agent-ui/ui/navigation-menu`

```ts
import * as React from "react";
import { NavigationMenu as NavigationMenuPrimitive } from "radix-ui";
declare function NavigationMenu({ className, children, viewport, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Root> & {
    viewport?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function NavigationMenuList({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.List>): import("react/jsx-runtime").JSX.Element;
declare function NavigationMenuItem({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Item>): import("react/jsx-runtime").JSX.Element;
declare const navigationMenuTriggerStyle: (props?: import("class-variance-authority/types").ClassProp | undefined) => string;
declare function NavigationMenuTrigger({ className, children, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function NavigationMenuContent({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function NavigationMenuViewport({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Viewport>): import("react/jsx-runtime").JSX.Element;
declare function NavigationMenuLink({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Link>): import("react/jsx-runtime").JSX.Element;
declare function NavigationMenuIndicator({ className, ...props }: React.ComponentProps<typeof NavigationMenuPrimitive.Indicator>): import("react/jsx-runtime").JSX.Element;
export { NavigationMenu, NavigationMenuList, NavigationMenuItem, NavigationMenuContent, NavigationMenuTrigger, NavigationMenuLink, NavigationMenuIndicator, NavigationMenuViewport, navigationMenuTriggerStyle, };
```

## ui/pagination

Import：`@oworker/open-agent-ui/ui/pagination`

```ts
import * as React from "react";
import { type Button } from "./button.js";
declare function Pagination({ className, ...props }: React.ComponentProps<"nav">): import("react/jsx-runtime").JSX.Element;
declare function PaginationContent({ className, ...props }: React.ComponentProps<"ul">): import("react/jsx-runtime").JSX.Element;
declare function PaginationItem({ ...props }: React.ComponentProps<"li">): import("react/jsx-runtime").JSX.Element;
type PaginationLinkProps = {
    isActive?: boolean;
} & Pick<React.ComponentProps<typeof Button>, "size"> & React.ComponentProps<"a">;
declare function PaginationLink({ className, isActive, size, ...props }: PaginationLinkProps): import("react/jsx-runtime").JSX.Element;
declare function PaginationPrevious({ className, ...props }: React.ComponentProps<typeof PaginationLink>): import("react/jsx-runtime").JSX.Element;
declare function PaginationNext({ className, ...props }: React.ComponentProps<typeof PaginationLink>): import("react/jsx-runtime").JSX.Element;
declare function PaginationEllipsis({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
export { Pagination, PaginationContent, PaginationLink, PaginationItem, PaginationPrevious, PaginationNext, PaginationEllipsis, };
```

## ui/popover

Import：`@oworker/open-agent-ui/ui/popover`

```ts
import * as React from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
declare function Popover({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function PopoverTrigger({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function PopoverContent({ className, align, sideOffset, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function PopoverAnchor({ ...props }: React.ComponentProps<typeof PopoverPrimitive.Anchor>): import("react/jsx-runtime").JSX.Element;
declare function PopoverHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function PopoverTitle({ className, ...props }: React.ComponentProps<"h2">): import("react/jsx-runtime").JSX.Element;
declare function PopoverDescription({ className, ...props }: React.ComponentProps<"p">): import("react/jsx-runtime").JSX.Element;
export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor, PopoverHeader, PopoverTitle, PopoverDescription, };
```

## ui/progress

Import：`@oworker/open-agent-ui/ui/progress`

```ts
import * as React from "react";
import { Progress as ProgressPrimitive } from "radix-ui";
declare function Progress({ className, value, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
export { Progress };
```

## ui/questionnaire

Import：`@oworker/open-agent-ui/ui/questionnaire`

```ts
import * as React from "react";
import { Questionnaire as QuestionnairePrimitive } from "@shadcn/react/questionnaire";
import { type Button } from "./button.js";
declare function Questionnaire({ className, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireItem({ className, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Item>): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireTitle({ className, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Title>): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireDescription({ className, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Description>): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireChoices({ className, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Choices>): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireChoice({ children, className, multipleSelection, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Choice> & {
    readonly multipleSelection?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireChoiceDescription({ className, ...props }: React.ComponentProps<"span">): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireSubmit({ children, className, size, variant, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Submit> & Pick<React.ComponentProps<typeof Button>, "size" | "variant">): import("react/jsx-runtime").JSX.Element;
declare function QuestionnaireError({ className, ...props }: React.ComponentProps<typeof QuestionnairePrimitive.Error>): import("react/jsx-runtime").JSX.Element;
export { Questionnaire, QuestionnaireChoice, QuestionnaireChoiceDescription, QuestionnaireChoices, QuestionnaireDescription, QuestionnaireError, QuestionnaireItem, QuestionnaireSubmit, QuestionnaireTitle, };
```

## ui/radio-group

Import：`@oworker/open-agent-ui/ui/radio-group`

```ts
import * as React from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
declare function RadioGroup({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function RadioGroupItem({ className, ...props }: React.ComponentProps<typeof RadioGroupPrimitive.Item>): import("react/jsx-runtime").JSX.Element;
export { RadioGroup, RadioGroupItem };
```

## ui/resizable

Import：`@oworker/open-agent-ui/ui/resizable`

```ts
import * as ResizablePrimitive from "react-resizable-panels";
declare function ResizablePanelGroup({ className, ...props }: ResizablePrimitive.GroupProps): import("react/jsx-runtime").JSX.Element;
declare function ResizablePanel({ ...props }: ResizablePrimitive.PanelProps): import("react/jsx-runtime").JSX.Element;
declare function ResizableHandle({ withHandle, className, ...props }: ResizablePrimitive.SeparatorProps & {
    withHandle?: boolean;
}): import("react/jsx-runtime").JSX.Element;
export { ResizableHandle, ResizablePanel, ResizablePanelGroup };
```

## ui/scroll-area

Import：`@oworker/open-agent-ui/ui/scroll-area`

```ts
import * as React from "react";
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui";
declare function ScrollArea({ className, children, ...props }: React.ComponentProps<typeof ScrollAreaPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function ScrollBar({ className, orientation, ...props }: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar>): import("react/jsx-runtime").JSX.Element;
export { ScrollArea, ScrollBar };
```

## ui/select

Import：`@oworker/open-agent-ui/ui/select`

```ts
import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
declare function Select({ ...props }: React.ComponentProps<typeof SelectPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function SelectGroup({ ...props }: React.ComponentProps<typeof SelectPrimitive.Group>): import("react/jsx-runtime").JSX.Element;
declare function SelectValue({ ...props }: React.ComponentProps<typeof SelectPrimitive.Value>): import("react/jsx-runtime").JSX.Element;
declare function SelectTrigger({ className, size, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger> & {
    size?: "sm" | "default";
}): import("react/jsx-runtime").JSX.Element;
declare function SelectContent({ className, children, position, align, ...props }: React.ComponentProps<typeof SelectPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
declare function SelectLabel({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Label>): import("react/jsx-runtime").JSX.Element;
declare function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>): import("react/jsx-runtime").JSX.Element;
declare function SelectSeparator({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.Separator>): import("react/jsx-runtime").JSX.Element;
declare function SelectScrollUpButton({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>): import("react/jsx-runtime").JSX.Element;
declare function SelectScrollDownButton({ className, ...props }: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>): import("react/jsx-runtime").JSX.Element;
export { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectScrollDownButton, SelectScrollUpButton, SelectSeparator, SelectTrigger, SelectValue, };
```

## ui/separator

Import：`@oworker/open-agent-ui/ui/separator`

```ts
import * as React from "react";
import { Separator as SeparatorPrimitive } from "radix-ui";
declare function Separator({ className, orientation, decorative, ...props }: React.ComponentProps<typeof SeparatorPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
export { Separator };
```

## ui/sheet

Import：`@oworker/open-agent-ui/ui/sheet`

```ts
import * as React from "react";
import { Dialog as SheetPrimitive } from "radix-ui";
declare function Sheet({ ...props }: React.ComponentProps<typeof SheetPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function SheetTrigger({ ...props }: React.ComponentProps<typeof SheetPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function SheetClose({ ...props }: React.ComponentProps<typeof SheetPrimitive.Close>): import("react/jsx-runtime").JSX.Element;
declare function SheetContent({ className, children, side, showCloseButton, ...props }: React.ComponentProps<typeof SheetPrimitive.Content> & {
    side?: "top" | "right" | "bottom" | "left";
    showCloseButton?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function SheetHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SheetFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SheetTitle({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Title>): import("react/jsx-runtime").JSX.Element;
declare function SheetDescription({ className, ...props }: React.ComponentProps<typeof SheetPrimitive.Description>): import("react/jsx-runtime").JSX.Element;
export { Sheet, SheetTrigger, SheetClose, SheetContent, SheetHeader, SheetFooter, SheetTitle, SheetDescription, };
```

## ui/sidebar

Import：`@oworker/open-agent-ui/ui/sidebar`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Button } from "./button.js";
import { Input } from "./input.js";
import { Separator } from "./separator.js";
import { TooltipContent } from "./tooltip.js";
type SidebarContextProps = {
    state: "expanded" | "collapsed";
    open: boolean;
    setOpen: (open: boolean) => void;
    openMobile: boolean;
    setOpenMobile: (open: boolean) => void;
    isMobile: boolean;
    toggleSidebar: () => void;
};
declare function useSidebar(): SidebarContextProps;
declare function SidebarProvider({ defaultOpen, open: openProp, onOpenChange: setOpenProp, className, style, children, ...props }: React.ComponentProps<"div"> & {
    defaultOpen?: boolean;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
}): import("react/jsx-runtime").JSX.Element;
declare function Sidebar({ side, variant, collapsible, className, children, ...props }: React.ComponentProps<"div"> & {
    side?: "left" | "right";
    variant?: "sidebar" | "floating" | "inset";
    collapsible?: "offcanvas" | "icon" | "none";
}): import("react/jsx-runtime").JSX.Element;
declare function SidebarTrigger({ className, onClick, ...props }: React.ComponentProps<typeof Button>): import("react/jsx-runtime").JSX.Element;
declare function SidebarRail({ className, ...props }: React.ComponentProps<"button">): import("react/jsx-runtime").JSX.Element;
declare function SidebarInset({ className, ...props }: React.ComponentProps<"main">): import("react/jsx-runtime").JSX.Element;
declare function SidebarInput({ className, ...props }: React.ComponentProps<typeof Input>): import("react/jsx-runtime").JSX.Element;
declare function SidebarHeader({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SidebarFooter({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SidebarSeparator({ className, ...props }: React.ComponentProps<typeof Separator>): import("react/jsx-runtime").JSX.Element;
declare function SidebarContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SidebarGroup({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SidebarGroupLabel({ className, asChild, ...props }: React.ComponentProps<"div"> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function SidebarGroupAction({ className, asChild, ...props }: React.ComponentProps<"button"> & {
    asChild?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function SidebarGroupContent({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenu({ className, ...props }: React.ComponentProps<"ul">): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuItem({ className, ...props }: React.ComponentProps<"li">): import("react/jsx-runtime").JSX.Element;
declare const sidebarMenuButtonVariants: (props?: ({
    variant?: "default" | "outline" | null | undefined;
    size?: "default" | "sm" | "lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function SidebarMenuButton({ asChild, isActive, variant, size, tooltip, className, ...props }: React.ComponentProps<"button"> & {
    asChild?: boolean;
    isActive?: boolean;
    tooltip?: string | React.ComponentProps<typeof TooltipContent>;
} & VariantProps<typeof sidebarMenuButtonVariants>): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuAction({ className, asChild, showOnHover, ...props }: React.ComponentProps<"button"> & {
    asChild?: boolean;
    showOnHover?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuBadge({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuSkeleton({ className, showIcon, ...props }: React.ComponentProps<"div"> & {
    showIcon?: boolean;
}): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuSub({ className, ...props }: React.ComponentProps<"ul">): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuSubItem({ className, ...props }: React.ComponentProps<"li">): import("react/jsx-runtime").JSX.Element;
declare function SidebarMenuSubButton({ asChild, size, isActive, className, ...props }: React.ComponentProps<"a"> & {
    asChild?: boolean;
    size?: "sm" | "md";
    isActive?: boolean;
}): import("react/jsx-runtime").JSX.Element;
export { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInput, SidebarInset, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarMenuSkeleton, SidebarMenuSub, SidebarMenuSubButton, SidebarMenuSubItem, SidebarProvider, SidebarRail, SidebarSeparator, SidebarTrigger, useSidebar, };
```

## ui/skeleton

Import：`@oworker/open-agent-ui/ui/skeleton`

```ts
declare function Skeleton({ className, ...props }: React.ComponentProps<"div">): import("react/jsx-runtime").JSX.Element;
export { Skeleton };
```

## ui/slider

Import：`@oworker/open-agent-ui/ui/slider`

```ts
import * as React from "react";
import { Slider as SliderPrimitive } from "radix-ui";
declare function Slider({ className, defaultValue, value, min, max, ...props }: React.ComponentProps<typeof SliderPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
export { Slider };
```

## ui/sonner

Import：`@oworker/open-agent-ui/ui/sonner`

```ts
import { type ToasterProps } from "sonner";
declare const Toaster: ({ ...props }: ToasterProps) => import("react/jsx-runtime").JSX.Element;
export { Toaster };
```

## ui/spinner

Import：`@oworker/open-agent-ui/ui/spinner`

```ts
declare function Spinner({ className, ...props }: React.ComponentProps<"svg">): import("react/jsx-runtime").JSX.Element;
export { Spinner };
```

## ui/switch

Import：`@oworker/open-agent-ui/ui/switch`

```ts
import * as React from "react";
import { Switch as SwitchPrimitive } from "radix-ui";
declare function Switch({ className, size, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root> & {
    size?: "sm" | "default";
}): import("react/jsx-runtime").JSX.Element;
export { Switch };
```

## ui/table

Import：`@oworker/open-agent-ui/ui/table`

```ts
import * as React from "react";
declare function Table({ className, ...props }: React.ComponentProps<"table">): import("react/jsx-runtime").JSX.Element;
declare function TableHeader({ className, ...props }: React.ComponentProps<"thead">): import("react/jsx-runtime").JSX.Element;
declare function TableBody({ className, ...props }: React.ComponentProps<"tbody">): import("react/jsx-runtime").JSX.Element;
declare function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">): import("react/jsx-runtime").JSX.Element;
declare function TableRow({ className, ...props }: React.ComponentProps<"tr">): import("react/jsx-runtime").JSX.Element;
declare function TableHead({ className, ...props }: React.ComponentProps<"th">): import("react/jsx-runtime").JSX.Element;
declare function TableCell({ className, ...props }: React.ComponentProps<"td">): import("react/jsx-runtime").JSX.Element;
declare function TableCaption({ className, ...props }: React.ComponentProps<"caption">): import("react/jsx-runtime").JSX.Element;
export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption, };
```

## ui/tabs

Import：`@oworker/open-agent-ui/ui/tabs`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Tabs as TabsPrimitive } from "radix-ui";
declare function Tabs({ className, orientation, ...props }: React.ComponentProps<typeof TabsPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare const tabsListVariants: (props?: ({
    variant?: "default" | "line" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function TabsList({ className, variant, ...props }: React.ComponentProps<typeof TabsPrimitive.List> & VariantProps<typeof tabsListVariants>): import("react/jsx-runtime").JSX.Element;
declare function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>): import("react/jsx-runtime").JSX.Element;
export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants };
```

## ui/textarea

Import：`@oworker/open-agent-ui/ui/textarea`

```ts
import * as React from "react";
declare function Textarea({ className, ...props }: React.ComponentProps<"textarea">): import("react/jsx-runtime").JSX.Element;
export { Textarea };
```

## ui/toggle-group

Import：`@oworker/open-agent-ui/ui/toggle-group`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { ToggleGroup as ToggleGroupPrimitive } from "radix-ui";
import { toggleVariants } from "./toggle.js";
declare function ToggleGroup({ className, variant, size, spacing, children, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Root> & VariantProps<typeof toggleVariants> & {
    spacing?: number;
}): import("react/jsx-runtime").JSX.Element;
declare function ToggleGroupItem({ className, children, variant, size, ...props }: React.ComponentProps<typeof ToggleGroupPrimitive.Item> & VariantProps<typeof toggleVariants>): import("react/jsx-runtime").JSX.Element;
export { ToggleGroup, ToggleGroupItem };
```

## ui/toggle

Import：`@oworker/open-agent-ui/ui/toggle`

```ts
import * as React from "react";
import { type VariantProps } from "class-variance-authority";
import { Toggle as TogglePrimitive } from "radix-ui";
declare const toggleVariants: (props?: ({
    variant?: "default" | "outline" | null | undefined;
    size?: "default" | "sm" | "lg" | null | undefined;
} & import("class-variance-authority/types").ClassProp) | undefined) => string;
declare function Toggle({ className, variant, size, ...props }: React.ComponentProps<typeof TogglePrimitive.Root> & VariantProps<typeof toggleVariants>): import("react/jsx-runtime").JSX.Element;
export { Toggle, toggleVariants };
```

## ui/tooltip

Import：`@oworker/open-agent-ui/ui/tooltip`

```ts
import * as React from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
declare function TooltipProvider({ delayDuration, ...props }: React.ComponentProps<typeof TooltipPrimitive.Provider>): import("react/jsx-runtime").JSX.Element;
declare function Tooltip({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Root>): import("react/jsx-runtime").JSX.Element;
declare function TooltipTrigger({ ...props }: React.ComponentProps<typeof TooltipPrimitive.Trigger>): import("react/jsx-runtime").JSX.Element;
declare function TooltipContent({ className, sideOffset, children, hideArrow, ...props }: React.ComponentProps<typeof TooltipPrimitive.Content> & {
    hideArrow?: boolean;
}): import("react/jsx-runtime").JSX.Element;
export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
```
