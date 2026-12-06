import {
  router,
  type FormDataErrors,
  type FormDataKeys,
  type FormDataValues,
  type Method,
  type Progress,
  type RequestPayload,
  type UseFormSubmitOptions,
  type VisitOptions,
} from '@inertiajs/core'
import { cloneDeep } from 'es-toolkit'
import { createEffect, deep, snapshot } from 'solid-js'
import { createFormState, type TransformCallback } from './form-state'

export interface InertiaForm<TForm extends object = Record<string, any>> {
  data: TForm
  errors: FormDataErrors<TForm>
  hasErrors: boolean
  processing: boolean
  progress: Progress | null
  wasSuccessful: boolean
  recentlySuccessful: boolean
  isDirty: boolean

  setData<K extends FormDataKeys<TForm>>(key: K, value: FormDataValues<TForm, K>): void
  setData(values: Partial<TForm> | ((current: TForm) => TForm)): void
  setError<K extends FormDataKeys<TForm>>(field: K, value: string): void
  setError(errors: FormDataErrors<TForm>): void
  clearErrors(...fields: FormDataKeys<TForm>[]): void
  reset(...fields: FormDataKeys<TForm>[]): void
  setDefaults(values?: Partial<TForm>): void
  transform(callback: TransformCallback<TForm>): InertiaForm<TForm>

  submit(method: Method, url: string, options?: UseFormSubmitOptions): void
  get(url: string, options?: UseFormSubmitOptions): void
  post(url: string, options?: UseFormSubmitOptions): void
  put(url: string, options?: UseFormSubmitOptions): void
  patch(url: string, options?: UseFormSubmitOptions): void
  delete(url: string, options?: UseFormSubmitOptions): void
  cancel(): void

  getData(): TForm
  getFormData(): FormData
}

export default function useForm<TForm extends object = Record<string, any>>(): InertiaForm<TForm>
export default function useForm<TForm extends object>(data: TForm | (() => TForm)): InertiaForm<TForm>
export default function useForm<TForm extends object>(
  rememberKey: string | null | undefined,
  data: TForm | (() => TForm),
): InertiaForm<TForm>
export default function useForm<TForm extends object>(
  ...args:
    | []
    | [data: TForm | (() => TForm)]
    | [rememberKey: string | null | undefined, data: TForm | (() => TForm)]
): InertiaForm<TForm> {
  const [first, second] = args
  const rememberKey = typeof first === 'string' ? first : null
  const dataInput = (typeof first === 'string' ? second : first) as TForm | (() => TForm) | undefined

  const initialData =
    typeof dataInput === 'function' ? (dataInput as () => TForm)() : (dataInput ?? ({} as TForm))
  const remembered = rememberKey ? router.restore<TForm>(rememberKey) : undefined

  const state = createFormState<TForm>(cloneDeep(remembered ?? initialData), cloneDeep(initialData))

  if (rememberKey) {
    createEffect(
      () => snapshot(deep(state.data)),
      (value) => router.remember(value, rememberKey),
    )
  }

  const submitMethod = (method: Method) => (url: string, options?: UseFormSubmitOptions) =>
    form.submit(method, url, options)

  const form: InertiaForm<TForm> = {
    get data() {
      return state.data
    },
    get errors() {
      return state.errors
    },
    get hasErrors() {
      return state.hasErrors()
    },
    get processing() {
      return state.processing()
    },
    get progress() {
      return state.progress()
    },
    get wasSuccessful() {
      return state.wasSuccessful()
    },
    get recentlySuccessful() {
      return state.recentlySuccessful()
    },
    get isDirty() {
      return state.isDirty()
    },

    setData: state.setData,
    setError: state.setError,
    clearErrors: state.clearErrors,
    reset: state.reset,
    setDefaults: state.setDefaults,
    transform(callback) {
      state.transform(callback)
      return form
    },

    submit(method, url, options = {}) {
      if (typeof window === 'undefined') return

      const payload = (state.getTransform() ?? ((value: TForm) => value))(state.getData()) as RequestPayload

      const visitOptions: VisitOptions = {
        ...options,
        onCancelToken(token) {
          state.setCancelToken(token)
          options.onCancelToken?.(token)
        },
        onStart(visit) {
          state.markProcessing(true)
          options.onStart?.(visit)
        },
        onProgress(event) {
          state.markProgress(event ?? null)
          options.onProgress?.(event)
        },
        onSuccess(page) {
          state.clearErrors()
          state.markSuccessful()
          options.onSuccess?.(page)
        },
        onError(errors) {
          state.replaceErrors(errors as FormDataErrors<TForm>)
          options.onError?.(errors)
        },
        onFinish(visit) {
          state.finish()
          options.onFinish?.(visit)
        },
      }

      switch (method) {
        case 'get':
          router.get(url, payload, visitOptions)
          break
        case 'post':
          router.post(url, payload, visitOptions)
          break
        case 'put':
          router.put(url, payload, visitOptions)
          break
        case 'patch':
          router.patch(url, payload, visitOptions)
          break
        case 'delete':
          router.delete(url, { ...visitOptions, data: payload })
          break
        case 'query':
          router.query(url, payload, visitOptions)
          break
      }
    },

    get: submitMethod('get'),
    post: submitMethod('post'),
    put: submitMethod('put'),
    patch: submitMethod('patch'),
    delete: submitMethod('delete'),
    cancel: state.cancel,

    getData: state.getData,
    getFormData: state.getFormData,
  }

  return form
}
