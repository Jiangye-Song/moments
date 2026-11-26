"use client"

import { useRef, useState } from "react"
import useSWR from "swr"
import { Loader2, Music2, Upload } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { useLanguage } from "@/lib/language-context"

interface MusicSettingsData {
  url: string | null
}

const fetcher = async (url: string): Promise<MusicSettingsData> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error("Failed to load music settings")
  return response.json()
}

export function MusicSettings() {
  const { t } = useLanguage()
  const inputRef = useRef<HTMLInputElement>(null)
  const [isUploading, setIsUploading] = useState(false)
  const { data, error, isLoading, mutate } = useSWR<MusicSettingsData>("/api/music", fetcher)

  const handleUpload = async (file: File) => {
    setIsUploading(true)
    try {
      const presignResponse = await fetch("/api/music", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, type: file.type }),
      })
      if (!presignResponse.ok) throw new Error("Failed to prepare upload")

      const { presignedUrl, publicUrl } = await presignResponse.json()
      const uploadResponse = await fetch(presignedUrl, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      })
      if (!uploadResponse.ok) throw new Error("Failed to upload music file")

      const saveResponse = await fetch("/api/music", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: publicUrl }),
      })
      if (!saveResponse.ok) throw new Error("Failed to save music settings")

      await mutate({ url: publicUrl }, false)
      toast.success(t("musicUploaded"))
    } catch (error) {
      console.error("Background music upload failed:", error)
      toast.error(t("musicUploadFailed"))
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Music2 className="h-5 w-5 text-muted-foreground" />
          <CardTitle className="text-lg">{t("backgroundMusic")}</CardTitle>
        </div>
        <CardDescription>{t("backgroundMusicDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          {isLoading
            ? t("loading")
            : error
              ? t("musicLoadFailed")
              : data?.url
                ? t("backgroundMusicSet")
                : t("noBackgroundMusic")}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            if (file) void handleUpload(file)
            event.currentTarget.value = ""
          }}
        />
        <Button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isLoading || isUploading}
        >
          {isUploading ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <Upload className="h-4 w-4 mr-2" />
          )}
          {isUploading ? t("uploadingMusic") : t("uploadBackgroundMusic")}
        </Button>
      </CardContent>
    </Card>
  )
}
