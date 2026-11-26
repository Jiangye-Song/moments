"use client"
import { useState } from "react"
import useSWR from "swr"
import { Plus, Trash2, Loader2, User, Palette, Lock, UnlockIcon } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { useLanguage } from "@/lib/language-context"

interface SpecialUsername {
  id: string
  username: string
  color: string | null
  restricted: string
  createdAt: string
}

const fetcher = (url: string) => fetch(url).then((res) => res.json())

const colorOptions = [
  { value: "", label: "noneDefault", class: "text-primary" },
  { value: "orange", label: "colorOrange", class: "text-orange-500" },
  { value: "red", label: "colorRed", class: "text-red-500" },
  { value: "blue", label: "colorBlue", class: "text-blue-500" },
  { value: "green", label: "colorGreen", class: "text-green-500" },
  { value: "purple", label: "colorPurple", class: "text-purple-500" },
  { value: "pink", label: "colorPink", class: "text-pink-500" },
  { value: "yellow", label: "colorYellow", class: "text-yellow-500" },
  { value: "cyan", label: "colorCyan", class: "text-cyan-500" },
  { value: "emerald", label: "colorEmerald", class: "text-emerald-500" },
  { value: "violet", label: "colorViolet", class: "text-violet-500" },
  { value: "amber", label: "colorAmber", class: "text-amber-500" },
  { value: "teal", label: "colorTeal", class: "text-teal-500" },
  { value: "indigo", label: "colorIndigo", class: "text-indigo-500" },
  { value: "rose", label: "colorRose", class: "text-rose-500" },
  { value: "sky", label: "colorSky", class: "text-sky-500" },
] as const

export function SpecialUsernamesManager() {
  const { t } = useLanguage()
  const { data: usernames, mutate } = useSWR<SpecialUsername[]>("/api/special-usernames", fetcher)
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false)
  const [newUsername, setNewUsername] = useState("")
  const [newColor, setNewColor] = useState("")
  const [newRestricted, setNewRestricted] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const handleAdd = async () => {
    if (!newUsername.trim()) {
      toast.error(t("usernameCannotBeEmpty"))
      return
    }

    setIsAdding(true)
    try {
      const res = await fetch("/api/special-usernames", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername.trim(),
          color: newColor || null,
          restricted: newRestricted,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error === "Username already exists" ? t("usernameAlreadyExists") : t("usernameAddFailed"))
      }

      toast.success(t("usernameAdded"))
      setNewUsername("")
      setNewColor("")
      setNewRestricted(false)
      setIsAddDialogOpen(false)
      mutate()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("usernameAddFailed"))
    } finally {
      setIsAdding(false)
    }
  }

  const handleDelete = async (id: string) => {
    setDeletingId(id)
    try {
      const res = await fetch(`/api/special-usernames?id=${id}`, {
        method: "DELETE",
      })

      if (!res.ok) {
        throw new Error(t("usernameDeleteFailed"))
      }

      toast.success(t("usernameRemoved"))
      mutate()
    } catch (error) {
      toast.error(t("usernameDeleteFailed"))
    } finally {
      setDeletingId(null)
    }
  }

  const handleToggleRestricted = async (item: SpecialUsername) => {
    try {
      const res = await fetch("/api/special-usernames", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          restricted: item.restricted !== "true",
        }),
      })

      if (!res.ok) {
        throw new Error("Failed to update")
      }

      mutate()
    } catch (error) {
      toast.error(t("usernameUpdateFailed"))
    }
  }

  const handleColorChange = async (item: SpecialUsername, color: string) => {
    try {
      const res = await fetch("/api/special-usernames", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          color: color || null,
        }),
      })

      if (!res.ok) {
        throw new Error("Failed to update")
      }

      mutate()
    } catch (error) {
      toast.error(t("usernameColorUpdateFailed"))
    }
  }

  const getColorClass = (color: string | null) => {
    const found = colorOptions.find((c) => c.value === (color || ""))
    return found?.class || "text-primary"
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <User className="h-5 w-5" />
              {t("specialUsernames")}
            </CardTitle>
            <CardDescription>
              {t("specialUsernamesDescription")}
            </CardDescription>
          </div>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-2">
                <Plus className="h-4 w-4" />
                {t("add")}
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("addSpecialUsername")}</DialogTitle>
                <DialogDescription>
                  {t("addSpecialUsernameDescription")}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="username">{t("username")}</Label>
                  <Input
                    id="username"
                    placeholder={t("username")}
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="color">{t("highlightColor")}</Label>
                  <select
                    id="color"
                    value={newColor}
                    onChange={(e) => setNewColor(e.target.value)}
                    className="w-full h-10 px-3 rounded-md border border-input bg-background text-sm"
                  >
                    {colorOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {t(option.label)}
                      </option>
                    ))}
                  </select>
                  {newColor && (
                    <p className={`text-sm font-medium ${getColorClass(newColor)}`}>
                      {t("preview")}: {newUsername || t("username")}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="restricted"
                    checked={newRestricted}
                    onChange={(e) => setNewRestricted(e.target.checked)}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <Label htmlFor="restricted" className="text-sm font-normal">
                    {t("restrictedUsername")}
                  </Label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                  {t("cancel")}
                </Button>
                <Button onClick={handleAdd} disabled={isAdding}>
                  {isAdding ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t("adding")}
                    </>
                  ) : (
                    t("addUsername")
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {!usernames ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : usernames.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <User className="h-10 w-10 mx-auto mb-2 opacity-50" />
            <p>{t("noSpecialUsernames")}</p>
            <p className="text-sm">{t("specialUsernameHelp")}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {usernames.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-accent/50 transition-colors"
              >
                <span className={`font-medium flex-1 ${getColorClass(item.color)}`}>
                  {item.username}
                </span>
                <div className="flex items-center gap-2">
                  {/* Color selector */}
                  <div className="flex items-center gap-1">
                    <Palette className="h-4 w-4 text-muted-foreground" />
                    <select
                      value={item.color || ""}
                      onChange={(e) => handleColorChange(item, e.target.value)}
                      className="h-8 px-2 text-xs rounded border border-input bg-background"
                    >
                      {colorOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {t(option.label)}
                        </option>
                      ))}
                    </select>
                  </div>
                  {/* Restricted toggle */}
                  <Button
                    variant={item.restricted === "true" ? "default" : "outline"}
                    size="sm"
                    onClick={() => handleToggleRestricted(item)}
                    className="gap-1"
                  >
                    {item.restricted === "true" ? <Lock className="h-3 w-3" /> : <UnlockIcon className="h-3 w-3" />}
                  </Button>
                  {/* Delete button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(item.id)}
                    disabled={deletingId === item.id}
                    className="h-8 w-8 text-destructive hover:text-destructive"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Trash2 className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
