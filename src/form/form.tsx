import {
  config,
  formDataToObject,
  isUrlMethodPair,
  mergeDataIntoQueryString,
  resetFormFields,
  type FormComponentOnSubmitCompleteArguments,
  type FormComponentProps,
  type FormComponentRef,
  type FormComponentSlotProps,
  type FormDataConvertible,
  type FormDataKeys,
  type Method,
  type UrlMethodPair,
  type VisitOptions,
} from '@inertiajs/core'
import { type JSX } from '@solidjs/web'
import { isEqual } from 'es-toolkit'
import { createContext, createEffect, createSignal, omit, onCleanup, useContext } from 'solid-js'
import useForm from './use-form'

type FormSubmitOptions = Omit<VisitOptions, 'data' | 'onPrefetched' | 'onPrefetching'>

export interface InertiaFormProps<TForm extends object = Record<string, any>>
  extends FormComponentProps<TForm> {
  children: JSX.Element | ((props: FormComponentSlotProps<TForm>) => JSX.Element)
  /** Native attributes for the form element. */
  [key: string]: unknown
}

const FORM_KEYS = [
  'action',
  'method',
  'headers',
  'queryStringArrayFormat',
  'errorBag',
  'showProgress',
  'invalidateCacheTags',
  'onCancelToken',
  'onBefore',
  'onStart',
  'onProgress',
  'onFinish',
  'onCancel',
  'onSuccess',
  'onError',
  'onHttpException',
  'onNetworkError',
  'onFlash',
  'onSubmitComplete',
  'component',
  'instant',
  'transform',
  'optimistic',
  'options',
  'disableWhileProcessing',
  'cancelOnUnmount',
  'resetOnSuccess',
  'resetOnError',
  'setDefaultsOnSuccess',
  'validateFiles',
  'validationTimeout',
  'withAllErrors',
  'children',
] as const

const FormContext = createContext<FormComponentRef | undefined>(undefined)

const noop = () => undefined
const precognitionUnavailable = () => {
  throw new Error(
    'drift: precognition is Laravel-specific and is not implemented by this adapter; use server-side validation.',
  )
}

/**
 * A declarative form over `useForm`, without precognition.
 *
 * `action`, `method`, native `FormData`, dirty state, reset-on-error/success
 * and the slot props match the Inertia Form. Precognition methods throw a
 * clear error instead of pretending to validate.
 */
export default function Form<TForm extends Record<string, any> = Record<string, any>>(
  props: InertiaFormProps<TForm>,
): JSX.Element {
  const attrs = omit(props, ...FORM_KEYS)
  const form = useForm<Record<string, any>>({})
  const [formEl, setFormEl] = createSignal<HTMLFormElement>()
  let defaultData = new FormData()
  const [isDirty, setIsDirty] = createSignal(false)

  const resolvedMethod = (): Method => {
    const action = props.action
    if (action && isUrlMethodPair(action)) return action.method
    return (props.method ?? 'get').toLowerCase() as Method
  }

  const actionUrl = (): string | UrlMethodPair => props.action ?? ''

  const getFormData = (submitter?: HTMLElement | null): FormData => {
    const element = formEl()
    return element ? new FormData(element, submitter as HTMLElement | undefined) : new FormData()
  }

  const getData = (submitter?: HTMLElement | null): Record<string, FormDataConvertible> =>
    formDataToObject(getFormData(submitter)) as Record<string, FormDataConvertible>

  const getUrlAndData = (submitter?: HTMLElement | null): [string, Record<string, FormDataConvertible>] =>
    mergeDataIntoQueryString(
      resolvedMethod(),
      isUrlMethodPair(actionUrl()) ? (actionUrl() as UrlMethodPair).url : (actionUrl() as string),
      getData(submitter),
      props.queryStringArrayFormat,
    )

  const updateDirty = (event: Event) => {
    if (event.type === 'reset') {
      setIsDirty(false)
      return
    }
    setIsDirty(!isEqual(getData(), formDataToObject(defaultData)))
  }

  const clearErrors = (...fields: string[]): void => {
    ;(form.clearErrors as (...fields: string[]) => void)(...fields)
  }

  const reset = (...fields: string[]): void => {
    const element = formEl()
    if (element) resetFormFields(element, defaultData, fields)
    ;(form.reset as (...fields: string[]) => void)(...fields)
    setIsDirty(false)
  }

  const resetAndClearErrors = (...fields: string[]): void => {
    clearErrors(...fields)
    reset(...fields)
  }

  const defaults = (): void => {
    defaultData = getFormData()
    form.setDefaults(getData())
    setIsDirty(false)
  }

  const maybeReset = (option: boolean | string[] | undefined): void => {
    if (!option) return
    if (option === true) reset()
    else if (option.length > 0) reset(...option)
  }

  const submit = (submitter?: HTMLElement | null): void => {
    const [url, data] = getUrlAndData(submitter)
    if (resolvedMethod() === 'get' && (submitter as HTMLButtonElement | null)?.getAttribute('formtarget') === '_blank') {
      window.open(url, '_blank')
      return
    }

    const transform = (value: TForm): Record<string, FormDataConvertible> =>
      props.transform ? props.transform(value) : (value as Record<string, FormDataConvertible>)

    const options: FormSubmitOptions = {
      headers: props.headers,
      queryStringArrayFormat: props.queryStringArrayFormat,
      errorBag: props.errorBag,
      showProgress: props.showProgress,
      invalidateCacheTags: props.invalidateCacheTags,
      component: props.component,
      onCancelToken: props.onCancelToken,
      onBefore: props.onBefore,
      onStart: props.onStart,
      onProgress: props.onProgress,
      onFinish: props.onFinish,
      onCancel: props.onCancel,
      onHttpException: props.onHttpException,
      onNetworkError: props.onNetworkError,
      onFlash: props.onFlash,
      optimistic: props.optimistic
        ? (pageProps) => props.optimistic!(pageProps, data as TForm)
        : undefined,
      ...props.options,
      onSuccess: async (...args) => {
        await props.onSuccess?.(...args)
        props.onSubmitComplete?.({ reset, defaults } as FormComponentOnSubmitCompleteArguments)
        maybeReset(props.resetOnSuccess)
        if (props.setDefaultsOnSuccess) defaults()
      },
      onError: (...args) => {
        props.onError?.(...args)
        maybeReset(props.resetOnError)
      },
    }

    form.transform(() => transform(data as TForm))
    form.submit(resolvedMethod(), url, options)
    form.transform((value) => transform(value as TForm))
  }

  const exposed: FormComponentRef<Record<string, any>> = {
    get errors() {
      return form.errors
    },
    get hasErrors() {
      return form.hasErrors
    },
    get processing() {
      return form.processing
    },
    get progress() {
      return form.progress
    },
    get wasSuccessful() {
      return form.wasSuccessful
    },
    get recentlySuccessful() {
      return form.recentlySuccessful
    },
    get isDirty() {
      return isDirty()
    },
    validating: false,
    clearErrors: clearErrors as never,
    resetAndClearErrors: resetAndClearErrors as never,
    setError: form.setError as never,
    reset: reset as never,
    submit: () => submit(),
    cancel: form.cancel,
    defaults,
    getData: () => getData() as never,
    getFormData,
    valid: () => true,
    invalid: () => false,
    validate: precognitionUnavailable,
    touch: noop,
    touched: () => false,
    validator: precognitionUnavailable,
  }

  let detachListeners: (() => void) | undefined
  onCleanup(() => detachListeners?.())

  createEffect(
    () => formEl(),
    (element) => {
      if (!element) return
      detachListeners?.()
      defaultData = new FormData(element)
      form.setDefaults(formDataToObject(defaultData) as never)
      const events: Array<keyof HTMLElementEventMap> = ['input', 'change', 'reset']
      for (const event of events) element.addEventListener(event, updateDirty)
      setIsDirty(false)
      detachListeners = () => {
        for (const event of events) element.removeEventListener(event, updateDirty)
        if (props.cancelOnUnmount) form.cancel()
      }
    },
  )

  return (
    <FormContext value={exposed}>
      <form
        {...attrs}
        ref={(node: HTMLFormElement) => {
          setFormEl(node)
        }}
        action={isUrlMethodPair(actionUrl()) ? (actionUrl() as UrlMethodPair).url : (actionUrl() as string)}
        method={resolvedMethod() === 'get' ? 'get' : 'post'}
        inert={props.disableWhileProcessing && form.processing}
        onSubmit={(event: SubmitEvent) => {
          event.preventDefault()
          submit(event.submitter as HTMLElement | null)
        }}
      >
        {typeof props.children === 'function'
          ? (props.children as (props: FormComponentSlotProps<TForm>) => JSX.Element)(
              exposed as unknown as FormComponentSlotProps<TForm>,
            )
          : props.children}
      </form>
    </FormContext>
  )
}

export function useFormContext<TForm extends object = Record<string, any>>(): FormComponentRef<TForm> | undefined {
  return useContext(FormContext) as FormComponentRef<TForm> | undefined
}

export { Form }
export type { FormComponentRef as InertiaFormRef }
export { config }