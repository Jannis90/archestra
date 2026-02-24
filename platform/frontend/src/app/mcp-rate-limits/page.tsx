"use client";

import type { archestraApiTypes } from "@shared";
import { Edit, Plus, Save, Settings, Trash2, X } from "lucide-react";
import { useCallback, useMemo, useState } from "react";
import type { CatalogItem } from "@/app/mcp-catalog/_parts/mcp-server-card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PermissionButton } from "@/components/ui/permission-button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useProfiles } from "@/lib/agent.query";
import { useInternalMcpCatalog } from "@/lib/internal-mcp-catalog.query";
import {
  useCreateLimit,
  useDeleteLimit,
  useLimits,
  useUpdateLimit,
} from "@/lib/limits.query";

type LimitData = archestraApiTypes.GetLimitsResponses["200"][number];
type ProfileData = archestraApiTypes.GetAllAgentsResponses["200"][number];
type UsageStatus = "safe" | "warning" | "danger";
type McpLimitType = "mcp_server_calls" | "tool_calls";

const WINDOW_PRESETS = [
  { label: "1 minute", value: 60 },
  { label: "1 hour", value: 3_600 },
  { label: "1 day", value: 86_400 },
  { label: "1 week", value: 604_800 },
  { label: "1 month", value: 2_592_000 },
] as const;

function formatWindowSeconds(windowSeconds: number): string {
  const preset = WINDOW_PRESETS.find((p) => p.value === windowSeconds);
  if (preset) return preset.label;
  if (windowSeconds < 60) return `${windowSeconds}s`;
  if (windowSeconds < 3600) return `${Math.floor(windowSeconds / 60)}m`;
  return `${Math.floor(windowSeconds / 3600)}h`;
}

function McpLimitInlineForm({
  initialData,
  onSave,
  onCancel,
  profiles,
  mcpServers,
}: {
  initialData?: LimitData;
  onSave: (data: archestraApiTypes.CreateLimitData["body"]) => void;
  onCancel: () => void;
  profiles: ProfileData[];
  mcpServers: CatalogItem[];
}) {
  const [formData, setFormData] = useState({
    entityId: initialData?.entityId || "",
    limitType: (initialData?.limitType as McpLimitType) || "mcp_server_calls",
    mcpServerName: initialData?.mcpServerName || "",
    toolName: initialData?.toolName || "",
    limitValue: initialData?.limitValue?.toString() || "",
    windowSeconds: initialData?.windowSeconds?.toString() || "3600",
  });

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const limitValue = Number.parseInt(formData.limitValue, 10);
      const windowSeconds = Number.parseInt(formData.windowSeconds, 10);
      if (Number.isNaN(limitValue) || limitValue <= 0) return;
      if (Number.isNaN(windowSeconds) || windowSeconds <= 0) return;

      onSave({
        entityType: "agent",
        entityId: formData.entityId,
        limitType: formData.limitType,
        limitValue,
        mcpServerName: formData.mcpServerName,
        ...(formData.limitType === "tool_calls" && {
          toolName: formData.toolName,
        }),
        windowSeconds,
      });
    },
    [formData, onSave],
  );

  const isValid =
    formData.limitValue &&
    Number.parseInt(formData.limitValue, 10) > 0 &&
    !Number.isNaN(Number.parseInt(formData.limitValue, 10)) &&
    formData.mcpServerName &&
    formData.windowSeconds &&
    formData.entityId &&
    (formData.limitType === "mcp_server_calls" || formData.toolName);

  return (
    <tr className="border-b">
      <td colSpan={7} className="p-4 bg-muted/30">
        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-center gap-4"
        >
          <div className="flex items-center gap-2">
            <Label htmlFor="profile" className="text-sm whitespace-nowrap">
              Profile
            </Label>
            <Select
              value={formData.entityId}
              onValueChange={(value) =>
                setFormData({ ...formData, entityId: value })
              }
            >
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select a profile" />
              </SelectTrigger>
              <SelectContent>
                {profiles.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    No profiles available
                  </div>
                ) : (
                  profiles.map((profile) => (
                    <SelectItem key={profile.id} value={profile.id}>
                      {profile.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label htmlFor="limitType" className="text-sm whitespace-nowrap">
              Type
            </Label>
            <Select
              value={formData.limitType}
              onValueChange={(value) =>
                setFormData({
                  ...formData,
                  limitType: value as McpLimitType,
                  toolName: "",
                })
              }
            >
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="mcp_server_calls">Per Server</SelectItem>
                <SelectItem value="tool_calls">Per Tool</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label htmlFor="mcpServer" className="text-sm whitespace-nowrap">
              MCP Server
            </Label>
            <Select
              value={formData.mcpServerName}
              onValueChange={(value) =>
                setFormData({ ...formData, mcpServerName: value })
              }
            >
              <SelectTrigger className="w-44">
                <SelectValue placeholder="Select server" />
              </SelectTrigger>
              <SelectContent>
                {mcpServers.length === 0 ? (
                  <div className="px-2 py-1.5 text-sm text-muted-foreground">
                    No MCP servers available
                  </div>
                ) : (
                  mcpServers.map((server) => (
                    <SelectItem key={server.id} value={server.name}>
                      {server.name}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          {formData.limitType === "tool_calls" && (
            <div className="flex items-center gap-2">
              <Label htmlFor="toolName" className="text-sm whitespace-nowrap">
                Tool
              </Label>
              <Input
                id="toolName"
                type="text"
                value={formData.toolName}
                onChange={(e) =>
                  setFormData({ ...formData, toolName: e.target.value })
                }
                placeholder="e.g. server__tool_name"
                className="w-48"
              />
            </div>
          )}

          <div className="flex items-center gap-2">
            <Label
              htmlFor="windowSeconds"
              className="text-sm whitespace-nowrap"
            >
              Window
            </Label>
            <Select
              value={formData.windowSeconds}
              onValueChange={(value) =>
                setFormData({ ...formData, windowSeconds: value })
              }
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WINDOW_PRESETS.map((preset) => (
                  <SelectItem
                    key={preset.value}
                    value={preset.value.toString()}
                  >
                    {preset.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label htmlFor="limitValue" className="text-sm whitespace-nowrap">
              Max Calls
            </Label>
            <Input
              id="limitValue"
              type="text"
              value={
                formData.limitValue
                  ? Number.parseInt(formData.limitValue, 10).toLocaleString()
                  : ""
              }
              onChange={(e) => {
                const value = e.target.value.replace(/[^0-9]/g, "");
                setFormData({ ...formData, limitValue: value });
              }}
              placeholder="e.g. 1,000"
              min="1"
              required
              className="w-28"
            />
          </div>

          <div className="flex gap-2 flex-shrink-0">
            <Button type="submit" disabled={!isValid} size="sm">
              <Save className="h-4 w-4 mr-1" />
              Save
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              size="sm"
            >
              <X className="h-4 w-4 mr-1" />
              Cancel
            </Button>
          </div>
        </form>
      </td>
    </tr>
  );
}

function McpLimitRow({
  limit,
  isEditing,
  onEdit,
  onSave,
  onCancel,
  onDelete,
  profiles,
  mcpServers,
  getProfileName,
}: {
  limit: LimitData;
  isEditing: boolean;
  onEdit: () => void;
  onSave: (data: archestraApiTypes.CreateLimitData["body"]) => void;
  onCancel: () => void;
  onDelete: () => void;
  profiles: ProfileData[];
  mcpServers: CatalogItem[];
  getProfileName: (limit: LimitData) => string;
}) {
  if (isEditing) {
    return (
      <McpLimitInlineForm
        initialData={limit}
        onSave={onSave}
        onCancel={onCancel}
        profiles={profiles}
        mcpServers={mcpServers}
      />
    );
  }

  const mcpUsage = (limit.mcpUsage as number | undefined) ?? 0;
  const percentage = (mcpUsage / limit.limitValue) * 100;
  let status: UsageStatus = "safe";
  if (percentage >= 90) status = "danger";
  else if (percentage >= 75) status = "warning";

  const limitTarget =
    limit.limitType === "tool_calls" && limit.toolName
      ? limit.toolName
      : limit.mcpServerName || "-";

  return (
    <tr className="border-b hover:bg-muted/30">
      <td className="p-4">
        <Badge
          variant={
            status === "danger"
              ? "destructive"
              : status === "warning"
                ? "secondary"
                : "default"
          }
        >
          {status === "danger"
            ? "Exceeded"
            : status === "warning"
              ? "Near Limit"
              : "Safe"}
        </Badge>
      </td>
      <td className="p-4 text-sm text-muted-foreground">
        {getProfileName(limit)}
      </td>
      <td className="p-4 text-sm">
        <Badge variant="outline">
          {limit.limitType === "tool_calls" ? "Per Tool" : "Per Server"}
        </Badge>
      </td>
      <td className="p-4 text-sm text-muted-foreground font-mono">
        {limitTarget}
      </td>
      <td className="p-4 text-sm text-muted-foreground">
        {limit.windowSeconds ? formatWindowSeconds(limit.windowSeconds) : "-"}
      </td>
      <td className="p-4">
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span>
              {mcpUsage.toLocaleString()} / {limit.limitValue.toLocaleString()}{" "}
              calls
            </span>
            <span>{percentage.toFixed(1)}%</span>
          </div>
          <Progress
            value={Math.min(percentage, 100)}
            className={`h-2 ${
              status === "danger"
                ? "bg-red-100"
                : status === "warning"
                  ? "bg-orange-100"
                  : ""
            }`}
          />
        </div>
      </td>
      <td className="p-4">
        <div className="flex items-center gap-2">
          <PermissionButton
            permissions={{ limit: ["update"] }}
            variant="ghost"
            size="sm"
            onClick={onEdit}
          >
            <Edit className="h-4 w-4" />
          </PermissionButton>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <PermissionButton
                permissions={{ limit: ["delete"] }}
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </PermissionButton>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete MCP Rate Limit</AlertDialogTitle>
                <AlertDialogDescription>
                  Are you sure you want to delete this rate limit? This action
                  cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={onDelete}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Delete
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </td>
    </tr>
  );
}

export default function McpRateLimitsPage() {
  const [editingLimitId, setEditingLimitId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const { data: allLimits = [], isLoading } = useLimits();
  const { data: mcpServers = [] } = useInternalMcpCatalog();
  const { data: profiles = [] } = useProfiles();

  // Filter to only MCP-related limits (mcp_server_calls and tool_calls)
  const limits = useMemo(
    () =>
      allLimits.filter(
        (l) =>
          l.limitType === "mcp_server_calls" || l.limitType === "tool_calls",
      ),
    [allLimits],
  );

  const deleteLimit = useDeleteLimit();
  const createLimit = useCreateLimit();
  const updateLimit = useUpdateLimit();

  const getProfileName = useCallback(
    (limit: LimitData) => {
      const profile = profiles.find((p) => p.id === limit.entityId);
      return profile?.name || limit.entityId;
    },
    [profiles],
  );

  const handleCreate = useCallback(
    async (data: archestraApiTypes.CreateLimitData["body"]) => {
      try {
        await createLimit.mutateAsync(data);
        setIsAdding(false);
      } catch {
        // Error handled by mutation hook
      }
    },
    [createLimit],
  );

  const handleUpdate = useCallback(
    async (id: string, data: archestraApiTypes.CreateLimitData["body"]) => {
      try {
        await updateLimit.mutateAsync({ id, ...data });
        setEditingLimitId(null);
      } catch {
        // Error handled by mutation hook
      }
    },
    [updateLimit],
  );

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteLimit.mutateAsync({ id });
    },
    [deleteLimit],
  );

  const handleCancel = useCallback(() => {
    setEditingLimitId(null);
    setIsAdding(false);
  }, []);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-xl">MCP Rate Limits</CardTitle>
              <CardDescription>
                Rate limits for MCP tool calls per profile. Limits can be
                applied per MCP server or per individual tool using a sliding
                window.
              </CardDescription>
            </div>
            <PermissionButton
              permissions={{ limit: ["create"] }}
              onClick={() => setIsAdding(true)}
              size="sm"
              disabled={isAdding || editingLimitId !== null}
            >
              <Plus className="h-4 w-4 mr-1" />
              Add Rate Limit
            </PermissionButton>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={`mcp-skeleton-${i}`}
                  className="h-16 bg-muted animate-pulse rounded"
                />
              ))}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Status</TableHead>
                  <TableHead>Profile</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Target</TableHead>
                  <TableHead>Window</TableHead>
                  <TableHead>Usage</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isAdding && (
                  <McpLimitInlineForm
                    onSave={handleCreate}
                    onCancel={handleCancel}
                    profiles={profiles}
                    mcpServers={mcpServers}
                  />
                )}
                {limits.length === 0 && !isAdding ? (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="text-center py-8 text-muted-foreground"
                    >
                      <Settings className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p>No MCP rate limits configured</p>
                      <p className="text-sm">
                        Click &quot;Add Rate Limit&quot; to get started
                      </p>
                    </TableCell>
                  </TableRow>
                ) : (
                  limits.map((limit) => (
                    <McpLimitRow
                      key={limit.id}
                      limit={limit}
                      isEditing={editingLimitId === limit.id}
                      onEdit={() => setEditingLimitId(limit.id)}
                      onSave={(data) => handleUpdate(limit.id, data)}
                      onCancel={handleCancel}
                      onDelete={() => handleDelete(limit.id)}
                      profiles={profiles}
                      mcpServers={mcpServers}
                      getProfileName={getProfileName}
                    />
                  ))
                )}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
