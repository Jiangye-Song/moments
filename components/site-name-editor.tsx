"use client"

import { useEffect, useState } from "react"
import useSWR from "swr"
import { Loader2, Save } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useLanguage } from "@/lib/language-context"
import { DEFAULT_SITE_NAMES, languageNames, type Language, type SiteNames } from "@/lib/i18n"

const LANGUAGES: Language[] = ["en", "zh-CN", "zh-TW", "ja"]
const EMPTY_SITE_NAMES: SiteNames = { en: "", "zh-CN": "", "zh-TW": "", ja: "" }

const fetcher = async (url: string): Promise<{ names: SiteNames }> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Failed to load website names")
  return response.json()
}

export function SiteNameEditor() {
  const { t } = useLanguage()
  const [names, setNames] = useState<SiteNames>(EMPTY_SITE_NAMES)
  const [isSaving, setIsSaving] = useState(false)
  const { data, error, isLoading, mutate } = useSWR<{ names: SiteNames }>("/api/site-names", fetcher)

  useEffect(() => {
    if (data) setNames(data.names)
  }, [data])

  const handleSave = async () => {
    setIsSaving(true)
    try {
      const response = await fetch("/api/site-names", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ names }),
      })
      if (!response.ok) throw new Error("Failed to save website names")
      const result: { names: SiteNames } = await response.json()
      setNames(result.names)
      await mutate(result, false)
      toast.success(t("siteNameSaved"))
    } catch (error) {
      console.error("Saving website names failed:", error)
      toast.error(t("siteNameSaveFailed"))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("siteNameSettings")}</CardTitle>
        <CardDescription>{t("siteNameSettingsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <p className="text-sm text-destructive">{t("siteNameLoadFailed")}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {LANGUAGES.map((language) => (
            <div key={language} className="space-y-2">
              <Label htmlFor={`site-name-${language}`}>{languageNames[language]}</Label>
              <Input
                id={`site-name-${language}`}
                value={names[language]}
                placeholder={DEFAULT_SITE_NAMES[language]}
                maxLength={60}
                onChange={(event) => setNames((current) => ({
                  ...current,
                  [language]: event.target.value,
                }))}
                disabled={isLoading || !!error || isSaving}
              />
            </div>
          ))}
        </div>
        <Button onClick={handleSave} disabled={isLoading || !!error || isSaving}>
          {isSaving ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Save className="h-4 w-4 mr-2" />
          )}
          {isSaving ? t("saving") : t("save")}
        </Button>
      </CardContent>
    </Card>
  )
}
