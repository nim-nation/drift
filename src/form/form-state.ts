import {
  config,
  objectToFormData,
  type CancelToken,
  type FormDataErrors,
  type FormDataKeys,
  type FormDataValues,
  type Progress,
  type RequestPayload,
} from '@inertiajs/core'
import { cloneDeep, isEqual } from 'es-toolkit'
import {
  createMemo,
  createSignal,
  createStore,
  deep,
  onCleanup,
  reconcile,
  snapshot,
} from 'solid-js'

export type TransformCallback<TForm> = (data: TForm) => RequestPayload

export interface FormState<TForm extends object> {
  data: TForm
  errors: FormDataErrors<TForm>
  hasErrors: () => boolean
  isDirty: () => boolean
  processing: () => boolean
  progress: () => Progress | null
  wasSuccessful: () => boolean
  recentlySuccessful: () => boolean

  setData<K extends FormDataKeys<TForm>>(key: K, value: FormDataValues<TForm, K>): void
  setData(values: Partial<TForm> | ((current: TForm) => TForm)): void
  setError<K extends FormDataKeys<TForm>>(field: K, value: string): void
  setError(errors: FormDataErrors<TForm>): void
  clearErrors(...fields: FormDataKeys<TForm>[]): void
  reset(...fields: FormDataKeys<TForm>[]): void
  setDefaults(values?: Partial<TForm>): void
  transform(callback: TransformCallback<TForm>): void
  getTransform: () => TransformCallback<TForm> | undefined

  markProcessing: (value: boolean) => void
  markProgress: (value: Progress | null) => void
  markSuccessful: () => void
  replaceErrors: (errors: FormDataErrors<TForm>) => void
  setCancelToken: (token: CancelToken | null) => void
  cancel: () => void
  finish: () => void

  getData: () => TForm
  getFormData: () => FormData
}

function getPath(source: unknown, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>(
      (value, key) => (value == null ? value : (value as Record<string, unknown>)[key]),
      source,
    )
}

export function createFormState<TForm extends object>(
  initialData: TForm,
  defaultsData: TForm = initialData,
): FormState<TForm> {
  // Forms are objects at the shape level. The casts only satisfy createStore's
  // and createSignal's "this generic could be a function" guards.
  const [data, setDataStore] = createStore<TForm>(cloneDeep(initialData) as any)
  const [errors, setErrorsStore] = createStore<FormDataErrors<TForm>>({} as any)
  const [defaults, setDefaultsSignal] = createSignal<TForm>(cloneDeep(defaultsData) as any)
  const [processing, setProcessing] = createSignal(false)
  const [progress, setProgress] = createSignal<Progress | null>(null)
  const [wasSuccessful, setWasSuccessful] = createSignal(false)
  const [recentlySuccessful, setRecentlySuccessful] = createSignal(false)

  let cancelToken: CancelToken | null = null
  let successTimer: ReturnType<typeof setTimeout> | undefined
  let transformCallback: TransformCallback<TForm> | undefined

  onCleanup(() => clearTimeout(successTimer))

  const hasErrors = createMemo(() => Object.keys(errors).length > 0)

  // deep() subscribes to every reachable field; snapshot() hands back a
  // plain value without untracking the subscription we just made.
  const isDirty = createMemo(() => !isEqual(snapshot(deep(data)), defaults()))

  function setPath(path: string, value: unknown) {
    const keys = path.split('.')
    setDataStore((draft) => {
      let target = draft as Record<string, unknown>
      for (const key of keys.slice(0, -1)) {
        const next = target[key]
        if (next === null || typeof next !== 'object') target[key] = {}
        target = target[key] as Record<string, unknown>
      }
      target[keys[keys.length - 1]] = value
    })
  }

  function setData<K extends FormDataKeys<TForm>>(key: K, value: FormDataValues<TForm, K>): void
  function setData(values: Partial<TForm> | ((current: TForm) => TForm)): void
  function setData(keyOrValues: unknown, value?: unknown): void {
    if (typeof keyOrValues === 'string' || typeof keyOrValues === 'number') {
      setPath(String(keyOrValues), value)
      return
    }

    if (typeof keyOrValues === 'function') {
      const next = (keyOrValues as (current: TForm) => TForm)(snapshot(data))
      setDataStore((draft) => {
        Object.assign(draft, next)
      })
      return
    }

    if (keyOrValues && typeof keyOrValues === 'object') {
      setDataStore((draft) => {
        Object.assign(draft, keyOrValues)
      })
    }
  }

  function setError<K extends FormDataKeys<TForm>>(field: K, value: string): void
  function setError(errors: FormDataErrors<TForm>): void
  function setError(fieldOrErrors: unknown, value?: string): void {
    const patch =
      typeof fieldOrErrors === 'object' && fieldOrErrors !== null
        ? (fieldOrErrors as Record<string, string>)
        : { [String(fieldOrErrors)]: value as string }

    setErrorsStore(reconcile({ ...snapshot(errors), ...patch } as FormDataErrors<TForm>))
  }

  function clearErrors(...fields: FormDataKeys<TForm>[]): void {
    if (fields.length === 0) {
      setErrorsStore(reconcile({} as FormDataErrors<TForm>))
      return
    }

    const next = { ...snapshot(errors) } as Record<string, unknown>
    for (const field of fields) delete next[String(field)]
    setErrorsStore(reconcile(next as FormDataErrors<TForm>))
  }

  function reset(...fields: FormDataKeys<TForm>[]): void {
    if (fields.length === 0) {
      setDataStore(reconcile(cloneDeep(defaults())))
      clearErrors()
      return
    }

    for (const field of fields) setPath(String(field), cloneDeep(getPath(defaults(), String(field))))
    clearErrors(...fields)
  }

  function setDefaults(values?: Partial<TForm>): void {
    setDefaultsSignal((current) => (values ? { ...current, ...cloneDeep(values) } : snapshot(data)))
  }

  function markSuccessful(): void {
    setWasSuccessful(true)
    setRecentlySuccessful(true)
    clearTimeout(successTimer)
    successTimer = setTimeout(
      () => setRecentlySuccessful(false),
      config.get('form.recentlySuccessfulDuration'),
    )
  }

  return {
    data,
    errors,
    hasErrors,
    isDirty,
    processing,
    progress,
    wasSuccessful,
    recentlySuccessful,
    setData,
    setError,
    clearErrors,
    reset,
    setDefaults,
    transform: (callback) => {
      transformCallback = callback
    },
    getTransform: () => transformCallback,
    markProcessing: setProcessing,
    markProgress: setProgress,
    markSuccessful,
    replaceErrors: (next) => setErrorsStore(reconcile(cloneDeep(next))),
    setCancelToken: (token) => {
      cancelToken = token
    },
    cancel: () => cancelToken?.cancel(),
    finish: () => {
      cancelToken = null
      setProcessing(false)
      setProgress(null)
    },
    getData: () => snapshot(data) as TForm,
    getFormData: () => objectToFormData(snapshot(data) as never),
  }
}
