import 'vite/types/customEvent.d.ts'

export interface HMRUpdate {
  spritemap: string
  id: string | null
  /** Id of the element the spritemap is injected in, only with `injectSvgOnDev` */
  wrapperId?: string
  route: {
    name: string
    url: string
  }
}

declare module 'vite/types/customEvent.d.ts' {
  interface CustomEventMap {
    'vite-plugin-svg-spritemap:update': HMRUpdate
  }
}
