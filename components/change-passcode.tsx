"use client"

import { useState } from "react"
import { Eye, EyeOff, Loader2, Key } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { toast } from "sonner"
import { useLanguage } from "@/lib/language-context"

export function ChangePasscode() {
  const { t } = useLanguage()
  const [currentPasscode, setCurrentPasscode] = useState("")
  const [newPasscode, setNewPasscode] = useState("")
  const [confirmPasscode, setConfirmPasscode] = useState("")
  const [showPasscodes, setShowPasscodes] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (newPasscode.length < 4) {
      toast.error(t("newPasscodeTooShort"))
      return
    }
    
    if (newPasscode !== confirmPasscode) {
      toast.error(t("newPasscodesMismatch"))
      return
    }
    
    setIsLoading(true)
    
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "change",
          currentPasscode,
          newPasscode,
        }),
      })
      
      const data = await response.json()
      
      if (!response.ok) {
        toast.error(data.error === "Current passcode is incorrect" ? t("incorrectCurrentPasscode") : t("passcodeChangeFailed"))
        return
      }
      
      toast.success(t("passcodeChanged"))
      setCurrentPasscode("")
      setNewPasscode("")
      setConfirmPasscode("")
    } catch {
      toast.error(t("networkErrorTryAgain"))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Key className="h-5 w-5 text-primary" />
          <CardTitle className="text-lg">{t("changePasscode")}</CardTitle>
        </div>
        <CardDescription>
          {t("changePasscodeDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="currentPasscode">{t("currentPasscode")}</Label>
            <div className="relative">
              <Input
                id="currentPasscode"
                type={showPasscodes ? "text" : "password"}
                value={currentPasscode}
                onChange={(e) => setCurrentPasscode(e.target.value)}
                placeholder={t("enterCurrentPasscode")}
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                onClick={() => setShowPasscodes(!showPasscodes)}
              >
                {showPasscodes ? (
                  <EyeOff className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <Eye className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="newPasscode">{t("newPasscode")}</Label>
            <Input
              id="newPasscode"
              type={showPasscodes ? "text" : "password"}
              value={newPasscode}
              onChange={(e) => setNewPasscode(e.target.value)}
              placeholder={t("enterNewPasscode")}
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="confirmNewPasscode">{t("confirmNewPasscode")}</Label>
            <Input
              id="confirmNewPasscode"
              type={showPasscodes ? "text" : "password"}
              value={confirmPasscode}
              onChange={(e) => setConfirmPasscode(e.target.value)}
              placeholder={t("confirmPasscodePlaceholder")}
            />
          </div>
          
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t("changing")}
              </>
            ) : (
              t("changePasscode")
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
