import {
  hasFiles,
  http,
  HttpCancelledError,
  HttpResponseError,
  isUrlMethodPair,
  mergeDataIntoQueryString,
  objectToFormData,
  type Errors,
  type FormDataConvertible,
  type FormDataErrors,
  type FormDataKeys,
  type FormDataValues,
  type Method,
  type Progress,
  type RequestPayload,
  type UrlMethodPair,
  type UseHttpSubmitOptions,
} from '@inertiajs/core'
import { cloneDeep } from 'es-toolkit'
import { createSignal } from 'solid-js'
import { createFormState, type TransformCallback } from './form/form-state'

export interface InertiaHttp<TForm extends object = Record<string, any>, TResponse = unknown> {
  data: TForm
  errors: FormDataErrors<TForm>
  hasErrors: boolean
  isDirty: boolean
  processing: boolean
  progress: Progress | null
  wasSuccessful: boolean
  recentlySuccessful: boolean
  response: TResponse | null

  setData<K extends FormDataKeys<TForm>>(key: K, value: FormDataValues<TForm, K>): void
  setData(values: Partial<TForm> | ((current: TForm) => TForm)): void
  setError<K extends FormDataKeys<TForm>>(field: K, value: string): void
  setError(errors: FormDataErrors<TForm>): void
  clearErrors(...fields: FormDataKeys<TForm>[]): void
  reset(...fields: FormDataKeys<TForm>[]): void
  setDefaults(values?: Partial<TForm>): void
  transform(callback: TransformCallback<TForm>): InertiaHttp<TForm, TResponse>
  cancel(): void

  submit(
    method?: Method | UrlMethodPair,
    url?: string,
    options?: UseHttpSubmitOptions<TResponse, TForm>,
  ): Promise<TResponse>
  get(url: string, options?: UseHttpSubmitOptions<TResponse, TForm>): Promise<TResponse>
  post(url: string, options?: UseHttpSubmitOptions<TResponse, TForm>): Promise<TResponse>
  put(url: string, options?: UseHttpSubmitOptions<TResponse, TForm>): Promise<TResponse>
  patch(url: string, options?: UseHttpSubmitOptions<TResponse, TForm>): Promise<TResponse>
  delete(url: string, options?: UseHttpSubmitOptions<TResponse, TForm>): Promise<TResponse>
  query(url: string, options?: UseHttpSubmitOptions<TResponse, TForm>): Promise<TResponse>
  getData(): TForm
  getFormData(): FormData
}

/**
 * Inertia's HTTP client as a Solid store, without precognition.
 *
 * Unlike `useForm`, this does not navigate: it submits to a URL and returns
 * the decoded response. A 422 response populates `errors` and resolves with
 * `undefined`, matching the Inertia Form semantics.
 */
export default function useHttp<TForm extends object = Record<string, any>, TResponse = unknown>(
  ...args: unknown[]
): InertiaHttp<TForm, TResponse> {
  const first = args[0]
  const second = args[1]
  const third = args[2]

  let defaultMethod: Method = 'get'
  let defaultUrl = ''
  let input: TForm | (() => TForm) = {} as TForm

  if (typeof first === 'string' && typeof second === 'string') {
    defaultMethod = first as Method
    defaultUrl = second
    input = (third ?? {}) as TForm | (() => TForm)
  } else if (isUrlMethodPair(first)) {
    defaultMethod = first.method
    defaultUrl = first.url
    input = (second ?? {}) as TForm | (() => TForm)
  } else if (first !== undefined) {
    input = first as TForm | (() => TForm)
  }

  const initialData = typeof input === 'function' ? (input as () => TForm)() : input
  const state = createFormState<TForm>(cloneDeep(initialData), cloneDeep(initialData))
  const [response, setResponse] = createSignal<TResponse | null>(null)

  const submit = async (
    submitMethod?: Method | UrlMethodPair,
    submitUrl = '',
    options: UseHttpSubmitOptions<TResponse, TForm> = {},
  ): Promise<TResponse> => {
    if (options.onBefore?.() === false) {
      throw new Error('Request cancelled by onBefore')
    }

    const pair = isUrlMethodPair(submitMethod) ? submitMethod : null
    const resolvedMethod = (pair ? pair.method : (submitMethod ?? defaultMethod)) as Method
    const resolvedUrl = pair ? pair.url : (submitUrl || defaultUrl)
    const requestMethod = resolvedMethod === 'query' ? 'get' : resolvedMethod

    const controller = new AbortController()
    state.setCancelToken({ cancel: () => controller.abort() })
    state.markProcessing(true)
    options.onStart?.()

    const transform = (state.getTransform() ?? ((value: TForm) => value)) as (
      value: TForm,
    ) => RequestPayload
    const transformed = transform(state.getData())
    const payload = transformed as Record<string, FormDataConvertible>

    let requestUrl = resolvedUrl
    let requestData: string | FormData | undefined
    let contentType: string | undefined

    if (requestMethod === 'get') {
      if (transformed instanceof FormData) {
        throw new Error('drift: a GET request cannot use FormData; return an object from transform.')
      }
      const merged = mergeDataIntoQueryString('get', resolvedUrl, payload, 'brackets')
      requestUrl = merged[0]
    } else if (transformed instanceof FormData) {
      requestData = transformed
    } else if (hasFiles(payload)) {
      requestData = objectToFormData(payload)
    } else {
      requestData = JSON.stringify(payload)
      contentType = 'application/json'
    }

    try {
      const httpResponse = await http.getClient().request({
        method: requestMethod,
        url: requestUrl,
        data: requestData,
        headers: {
          Accept: 'application/json',
          ...(contentType ? { 'Content-Type': contentType } : {}),
          ...options.headers,
        },
        signal: controller.signal,
        onUploadProgress: (event) => {
          state.markProgress(event)
          options.onProgress?.(event)
        },
      })

      const data = (httpResponse.data ? JSON.parse(httpResponse.data) : null) as TResponse

      if (httpResponse.status >= 200 && httpResponse.status < 300) {
        state.markSuccessful()
        ;(setResponse as (value: TResponse | null) => void)(data)
        options.onSuccess?.(data, httpResponse)
        return data
      }

      throw new HttpResponseError(`Request failed with status ${httpResponse.status}`, httpResponse)
    } catch (error) {
      if (error instanceof HttpResponseError) {
        if (error.response.status === 422) {
          const body = JSON.parse(error.response.data)
          const validationErrors = body.errors ?? {}
          state.replaceErrors(validationErrors)
          ;(options.onError as ((errors: Errors) => void) | undefined)?.(validationErrors)
          return undefined as TResponse
        }

        options.onHttpException?.(error.response)
        throw error
      }

      if (error instanceof HttpCancelledError || (error as Error).name === 'AbortError') {
        options.onCancel?.()
        throw new HttpCancelledError('Request was cancelled', resolvedUrl)
      }

      options.onNetworkError?.(error instanceof Error ? error : new Error('Unknown error'))
      throw error
    } finally {
      state.finish()
      options.onFinish?.()
    }
  }

  const form: InertiaHttp<TForm, TResponse> = {
    get data() {
      return state.data
    },
    get errors() {
      return state.errors
    },
    get hasErrors() {
      return state.hasErrors()
    },
    get isDirty() {
      return state.isDirty()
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
    get response() {
      return response()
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
    cancel: state.cancel,

    submit: (submitMethod, submitUrl, options) => submit(submitMethod, submitUrl, options),
    get: (target, options) => submit('get', target, options),
    post: (target, options) => submit('post', target, options),
    put: (target, options) => submit('put', target, options),
    patch: (target, options) => submit('patch', target, options),
    delete: (target, options) => submit('delete', target, options),
    query: (target, options) => submit('query', target, options),

    getData: state.getData,
    getFormData: state.getFormData,
  }

  return form
}

export { useHttp }