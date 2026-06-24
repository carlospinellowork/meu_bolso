"use client"

import * as React from "react"
import { Suspense } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { Wallet, Mail, Lock, AlertCircle, Loader2, ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { createClient } from "@/lib/supabase/client"

const authSchema = z.object({
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
})

type AuthFormValues = z.infer<typeof authSchema>

function LoginPageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const errorParam = searchParams.get("error")
  
  const [activeTab, setActiveTab] = React.useState<"signin" | "signup">("signin")
  const [isLoading, setIsLoading] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null)

  const supabase = createClient()

  // Zera mensagens ao trocar de aba
  React.useEffect(() => {
    setErrorMsg(null)
    setSuccessMsg(null)
  }, [activeTab])

  // Trata parâmetros de erro na URL
  React.useEffect(() => {
    if (errorParam === "auth-callback-failed") {
      setErrorMsg("Falha ao autenticar com o provedor. Tente novamente.")
    }
  }, [errorParam])

  const form = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  async function handleEmailAuth(values: AuthFormValues) {
    setIsLoading(true)
    setErrorMsg(null)
    setSuccessMsg(null)

    try {
      if (activeTab === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: values.email,
          password: values.password,
        })
        if (error) throw error
        
        router.push("/dashboard")
        router.refresh()
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: values.email,
          password: values.password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        })
        if (error) throw error

        if (data.session) {
          // Já logou direto
          router.push("/dashboard")
          router.refresh()
        } else {
          setSuccessMsg("Conta criada com sucesso! Verifique seu e-mail para confirmação.")
          form.reset()
        }
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Ocorreu um erro ao processar sua solicitação.")
    } finally {
      setIsLoading(false)
    }
  }

  async function handleGoogleLogin() {
    setIsLoading(true)
    setErrorMsg(null)
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      })
      if (error) throw error
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao conectar com o Google.")
      setIsLoading(false)
    }
  }

  return (
    <div className="flex-1 flex flex-col justify-center items-center px-4 py-12 sm:px-6 lg:px-8 bg-gradient-to-br from-neutral-950 via-neutral-900 to-neutral-950">
      <div className="w-full max-w-md space-y-8">
        
        {/* Logo/Brand Header */}
        <div className="flex flex-col items-center justify-center text-center space-y-3">
          <div className="p-3 bg-purple-900/20 border border-purple-500/30 rounded-2xl shadow-xl shadow-purple-500/5 animate-pulse">
            <Wallet className="h-10 w-10 text-purple-400" />
          </div>
          <div>
            <h2 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-purple-400 via-pink-400 to-purple-500 bg-clip-text text-transparent">
              Meu Bolso
            </h2>
            <p className="mt-1 text-sm text-neutral-400">
              Controle financeiro pessoal simples e direto.
            </p>
          </div>
        </div>

        {/* Tab Card */}
        <Card className="border-neutral-800 bg-neutral-900/40 backdrop-blur-xl shadow-2xl">
          <CardHeader className="pb-4">
            <Tabs
              value={activeTab}
              onValueChange={(v) => setActiveTab(v as "signin" | "signup")}
              className="w-full"
            >
              <TabsList className="grid w-full grid-cols-2 bg-neutral-950/60 p-1 border border-neutral-800/50">
                <TabsTrigger
                  value="signin"
                  className="data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400 rounded-md transition-all"
                >
                  Entrar
                </TabsTrigger>
                <TabsTrigger
                  value="signup"
                  className="data-[state=active]:bg-neutral-800 data-[state=active]:text-white text-neutral-400 rounded-md transition-all"
                >
                  Cadastrar
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>

          <CardContent>
            {/* Mensagem de Erro */}
            {errorMsg && (
              <div className="mb-4 p-3 bg-red-950/40 border border-red-500/30 text-red-200 text-sm rounded-lg flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Mensagem de Sucesso */}
            {successMsg && (
              <div className="mb-4 p-3 bg-emerald-950/40 border border-emerald-500/30 text-emerald-200 text-sm rounded-lg flex items-start gap-2.5">
                <AlertCircle className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleEmailAuth)} className="space-y-4">
                
                {/* Campo E-mail */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-neutral-300">E-mail</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Mail className="absolute left-3 top-3 h-4.5 w-4.5 text-neutral-500" />
                          <Input
                            placeholder="seu@email.com"
                            type="email"
                            className="pl-10 border-neutral-800 bg-neutral-950/50 text-white placeholder-neutral-600 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage className="text-red-400" />
                    </FormItem>
                  )}
                />

                {/* Campo Senha */}
                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-neutral-300">Senha</FormLabel>
                      <FormControl>
                        <div className="relative">
                          <Lock className="absolute left-3 top-3 h-4.5 w-4.5 text-neutral-500" />
                          <Input
                            placeholder="••••••"
                            type="password"
                            className="pl-10 border-neutral-800 bg-neutral-955/50 text-white placeholder-neutral-600 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage className="text-red-400" />
                    </FormItem>
                  )}
                />

                {/* Botão de Enviar */}
                <Button
                  type="submit"
                  className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-semibold py-2 px-4 rounded-lg shadow-lg hover:shadow-purple-500/20 transition-all duration-200 mt-2 flex items-center justify-center gap-2"
                  disabled={isLoading}
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : activeTab === "signin" ? (
                    <>
                      Entrar <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    "Criar Conta"
                  )}
                </Button>

              </form>
            </Form>

            {/* Separador */}
            <div className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-neutral-800"></div>
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-neutral-900/10 px-2 text-neutral-500 backdrop-blur-md">
                  Ou continue com
                </span>
              </div>
            </div>

            {/* Login com Google */}
            <Button
              variant="outline"
              className="w-full border-neutral-800 bg-neutral-950/30 hover:bg-neutral-800 text-neutral-200 hover:text-white transition-colors duration-200 flex items-center justify-center gap-2"
              onClick={handleGoogleLogin}
              disabled={isLoading}
            >
              <svg className="h-5 w-5 mr-1" viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg">
                <g transform="matrix(1, 0, 0, 1, 0, 0)">
                  <path d="M21.35,11.1H12v2.7h5.38c-0.24,1.28 -0.96,2.37 -2.04,3.1v2.58h3.3c1.93,-1.78 3.04,-4.4 3.04,-7.4C21.68,11.75 21.57,11.4 21.35,11.1z" fill="#4285F4" />
                  <path d="M12,20.8c2.6,0 4.8,-0.87 6.4,-2.37l-3.3,-2.58c-0.9,0.6 -2.07,0.98 -3.1,0.98 -2.38,0 -4.4,-1.6 -5.12,-3.78H3.45v2.66C5.07,18.9 8.3,20.8 12,20.8z" fill="#34A853" />
                  <path d="M6.88,13.05c-0.18,-0.54 -0.28,-1.1 -0.28,-1.68s0.1,-1.14 0.28,-1.68V7.03H3.45C2.8,8.33 2.4,9.88 2.4,11.5s0.4,3.18 1.05,4.47l3.43,-2.92z" fill="#FBBC05" />
                  <path d="M12,5.55c1.4,0 2.68,0.48 3.68,1.43l2.75,-2.75C16.8,2.78 14.6,1.9 12,1.9 8.3,1.9 5.07,3.8 3.45,7.03l3.43,2.66c0.72,-2.18 2.74,-3.78 5.12,-3.78z" fill="#EA4335" />
                </g>
              </svg>
              Google
            </Button>
          </CardContent>
          <CardFooter className="justify-center border-t border-neutral-800/40 pt-4">
            <p className="text-xs text-neutral-500 text-center">
              Ao continuar, você concorda com nossos Termos de Serviço e Política de Privacidade.
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex flex-col justify-center items-center bg-neutral-950 text-neutral-400 py-12">
        <Loader2 className="h-8 w-8 animate-spin text-purple-500 mb-2" />
        <span className="text-sm font-medium">Carregando...</span>
      </div>
    }>
      <LoginPageContent />
    </Suspense>
  )
}
