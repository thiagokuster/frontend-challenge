import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'
import { useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { ApiError } from '@/shared/api/errors'
import { queryKeys } from '@/shared/api/keys'
import { changePassword, fetchMe, logout, removeAvatar, updateAvatar, updateProfile } from '@/shared/api/resources'
import { passwordSchema, profileSchema } from '@/shared/contracts/schemas'
import { queryClient } from '@/app/query-client'
import { sessionStore } from '@/shared/session/store'
import { useSession } from '@/shared/session/use-session'
import { Button } from '@/shared/ui/button'
import { Field, Input, Textarea } from '@/shared/ui/field'
import type { z } from 'zod'

export function ProfilePage() {
  const session = useSession()
  const navigate = useNavigate()
  const client = useQueryClient()
  const me = useQuery({
    queryKey: queryKeys.me(session?.user.id ?? ''),
    queryFn: ({ signal }) => fetchMe(signal),
    enabled: Boolean(session),
  })
  const profile = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: '', username: '', email: '', bio: '', ensName: '' },
  })
  const hydrated = useRef(false)
  useEffect(() => {
    if (!me.data || hydrated.current) return
    profile.reset({
      displayName: me.data.displayName,
      username: me.data.username,
      email: me.data.email,
      bio: me.data.bio ?? '',
      ensName: me.data.ensName ?? '',
    })
    hydrated.current = true
  }, [me.data, profile])
  const password = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: '', nextPassword: '', confirmPassword: '' },
  })

  const save = useMutation({
    mutationFn: (values: z.infer<typeof profileSchema>) => updateProfile({ ...values, ensName: values.ensName || null }),
    onSuccess: (user) => {
      sessionStore.updateUser(user)
      toast.success('Perfil atualizado.')
      void client.invalidateQueries({ queryKey: queryKeys.me(user.id) })
    },
    onError: (error) => {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) profile.setError(field as 'email', { message })
        toast.error(error.message)
      }
    },
  })
  const pass = useMutation({
    mutationFn: (values: z.infer<typeof passwordSchema>) => changePassword(values.currentPassword, values.nextPassword),
    onSuccess: () => {
      password.reset()
      toast.success('Senha alterada.')
    },
    onError: (error) => {
      if (error instanceof ApiError && error.fieldErrors.currentPassword) {
        password.setError('currentPassword', { message: error.fieldErrors.currentPassword })
      }
      toast.error(error instanceof ApiError ? error.message : 'Não foi possível alterar a senha.')
    },
  })
  const avatar = useMutation({
    mutationFn: async (file: File) => {
      if (file.size > 512 * 1024) throw new ApiError({ message: 'A imagem precisa ter no máximo 512 KB.', code: 'AVATAR_TOO_LARGE', status: 422 })
      const dataUrl = await readFile(file)
      return updateAvatar(dataUrl)
    },
    onSuccess: (result) => {
      if (session && result.avatarUrl) sessionStore.updateUser({ ...session.user, avatarUrl: result.avatarUrl })
      toast.success('Avatar atualizado.')
    },
    onError: (error) => toast.error(error instanceof ApiError ? error.message : 'Não foi possível enviar o avatar.'),
  })

  return (
    <div className="mx-auto grid max-w-2xl gap-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold">Perfil</h1>
        <Button
          variant="ghost"
          onClick={() => {
            const ending = logout().catch(() => undefined)
            void queryClient.cancelQueries()
            sessionStore.clear()
            queryClient.clear()
            toast.success('Sessão encerrada.')
            void navigate({ to: '/' })
            void ending
          }}
        >
          Sair
        </Button>
      </div>
      <div className="flex items-center gap-4">
        {session?.user.avatarUrl ? (
          <img src={session.user.avatarUrl} alt={`Avatar de ${session.user.displayName}`} className="size-16 rounded-full object-cover" />
        ) : (
          <div className="grid size-16 place-items-center rounded-full bg-surface-raised text-sm">Avatar</div>
        )}
        <label className="text-sm text-primary">
          Alterar avatar
          <input
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) avatar.mutate(file)
            }}
          />
        </label>
        {session?.user.avatarUrl ? (
          <button
            type="button"
            className="text-sm text-secondary"
            onClick={() => {
              void removeAvatar().then(() => {
                if (session) sessionStore.updateUser({ ...session.user, avatarUrl: null })
              })
            }}
          >
            Remover
          </button>
        ) : null}
      </div>
      <form className="grid gap-4" noValidate onSubmit={profile.handleSubmit((values) => save.mutate(values))}>
        <Field id="display" label="Nome" error={profile.formState.errors.displayName?.message}>
          {(props) => <Input {...props} {...profile.register('displayName')} />}
        </Field>
        <Field id="user" label="Usuário" error={profile.formState.errors.username?.message}>
          {(props) => <Input {...props} {...profile.register('username')} />}
        </Field>
        <Field id="profile-email" label="E-mail" error={profile.formState.errors.email?.message}>
          {(props) => <Input {...props} type="email" {...profile.register('email')} />}
        </Field>
        <Field id="bio" label="Bio" error={profile.formState.errors.bio?.message}>
          {(props) => <Textarea {...props} {...profile.register('bio')} />}
        </Field>
        <Field id="profile-ens" label="Nome ENS" hint="Só na Ethereum. O sufixo .eth é fixo." error={profile.formState.errors.ensName?.message}>
          {(props) => (
            <div className="flex items-center gap-2">
              <Input className="min-w-0 flex-1" {...props} {...profile.register('ensName')} />
              <span className="text-sm text-secondary">.eth</span>
            </div>
          )}
        </Field>
        <Button type="submit" disabled={save.isPending}>Salvar</Button>
      </form>
      <form className="grid gap-4 rounded-2xl bg-surface-card p-5" noValidate onSubmit={password.handleSubmit((values) => pass.mutate(values))}>
        <h2 className="text-lg font-bold">Alterar senha</h2>
        <Field id="current" label="Senha atual" error={password.formState.errors.currentPassword?.message}>
          {(props) => <Input {...props} type="password" autoComplete="current-password" {...password.register('currentPassword')} />}
        </Field>
        <Field id="next" label="Nova senha" error={password.formState.errors.nextPassword?.message}>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...password.register('nextPassword')} />}
        </Field>
        <Field id="next-confirm" label="Confirmar nova senha" error={password.formState.errors.confirmPassword?.message}>
          {(props) => <Input {...props} type="password" autoComplete="new-password" {...password.register('confirmPassword')} />}
        </Field>
        <Button type="submit" disabled={pass.isPending}>Atualizar senha</Button>
      </form>
      <Link to="/account/wallets" className="text-sm text-primary">Gerenciar carteiras</Link>
    </div>
  )
}

function readFile(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Falha ao ler a imagem.'))
    reader.readAsDataURL(file)
  })
}
