import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { queryKeys } from '@/shared/api/keys'
import { ApiError } from '@/shared/api/errors'
import { login, mergeCart, register } from '@/shared/api/resources'
import { loginSchema, registerSchema } from '@/shared/contracts/schemas'
import { sessionStore } from '@/shared/session/store'
import { Button } from '@/shared/ui/button'
import { Field, Input } from '@/shared/ui/field'
import type { z } from 'zod'

export function LoginPage() {
  const search = useSearch({ from: '/login' })
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [show, setShow] = useState(false)
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof loginSchema>) => login(values.email, values.password),
    onSuccess: async (session) => {
      const guestId = sessionStore.getGuestId()
      const destination = search.redirect
      await queryClient.cancelQueries()
      sessionStore.setSession(session)
      queryClient.clear()
      const merge = mergeCart(guestId)
        .then((cart) => {
          queryClient.setQueryData(queryKeys.cart(`user:${session.user.id}`), cart)
        })
        .catch(() => {
          toast.message('Não foi possível juntar o carrinho do visitante.')
        })
      const waitsForCart = destination === '/cart' || destination.startsWith('/cart?') || destination.startsWith('/checkout')
      if (waitsForCart) await merge
      toast.success('Sessão iniciada.')
      void navigate({ to: destination })
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fieldErrors.email) form.setError('email', { message: error.fieldErrors.email })
      toast.error(error instanceof ApiError ? error.message : 'Falha no login.')
    },
  })

  return (
    <AuthCard title="Entrar" subtitle="Use uma conta fictícia para continuar a compra.">
      <form className="grid gap-4" noValidate onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        <Field id="login-email" label="E-mail" error={form.formState.errors.email?.message}>
          {(props) => <Input {...props} type="email" autoComplete="email" {...form.register('email')} />}
        </Field>
        <Field id="login-password" label="Senha" error={form.formState.errors.password?.message}>
          {(props) => (
            <div className="relative">
              <Input {...props} type={show ? 'text' : 'password'} autoComplete="current-password" {...form.register('password')} />
              <button type="button" className="absolute top-2 right-2 text-xs text-secondary" onClick={() => setShow((value) => !value)}>
                {show ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          )}
        </Field>
        <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? 'Entrando…' : 'Entrar'}</Button>
      </form>
      <p className="mt-4 text-sm text-secondary">
        Novo por aqui? <Link to="/register" search={{ redirect: search.redirect }} className="text-primary">Criar conta</Link>
      </p>
    </AuthCard>
  )
}

export function RegisterPage() {
  const search = useSearch({ from: '/register' })
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { displayName: '', username: '', email: '', password: '', confirmPassword: '' },
  })
  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof registerSchema>) =>
      register({ displayName: values.displayName, username: values.username, email: values.email, password: values.password }),
    onSuccess: async (session) => {
      const guestId = sessionStore.getGuestId()
      const destination = search.redirect
      await queryClient.cancelQueries()
      sessionStore.setSession(session)
      queryClient.clear()
      const merge = mergeCart(guestId)
        .then((cart) => {
          queryClient.setQueryData(queryKeys.cart(`user:${session.user.id}`), cart)
        })
        .catch(() => {
          toast.message('Não foi possível juntar o carrinho do visitante.')
        })
      const waitsForCart = destination === '/cart' || destination.startsWith('/cart?') || destination.startsWith('/checkout')
      if (waitsForCart) await merge
      toast.success('Conta criada.')
      void navigate({ to: destination })
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          form.setError(field as 'email' | 'username', { message })
        }
        toast.error(error.message)
      }
    },
  })

  return (
    <AuthCard title="Criar conta" subtitle="A senha é validada e armazenada apenas como hash na simulação.">
      <form className="grid gap-4" noValidate onSubmit={form.handleSubmit((values) => mutation.mutate(values))}>
        <Field id="name" label="Nome" error={form.formState.errors.displayName?.message}>
          {(props) => <Input {...props} {...form.register('displayName')} />}
        </Field>
        <Field id="username" label="Usuário" error={form.formState.errors.username?.message}>
          {(props) => <Input {...props} {...form.register('username')} />}
        </Field>
        <Field id="register-email" label="E-mail" error={form.formState.errors.email?.message}>
          {(props) => <Input {...props} type="email" autoComplete="email" {...form.register('email')} />}
        </Field>
        <Field id="register-password" label="Senha" error={form.formState.errors.password?.message}>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...form.register('password')} />}
        </Field>
        <Field id="confirm" label="Confirmar senha" error={form.formState.errors.confirmPassword?.message}>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...form.register('confirmPassword')} />}
        </Field>
        <Button type="submit" disabled={mutation.isPending}>Cadastrar</Button>
      </form>
      <p className="mt-4 text-sm text-secondary">
        Já tem conta? <Link to="/login" search={{ redirect: search.redirect }} className="text-primary">Entrar</Link>
      </p>
    </AuthCard>
  )
}

function AuthCard({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="mx-auto w-full max-w-md rounded-2xl bg-surface-card p-6 sm:p-8">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-2 text-sm text-text-secondary">{subtitle}</p>
      <div className="mt-6">{children}</div>
    </section>
  )
}
