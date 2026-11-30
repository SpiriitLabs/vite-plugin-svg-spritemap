import type { SVGProps } from 'react'
import type { Icons } from './Icons'
import spritemap from 'virtual:spritemap'

interface IconProps extends SVGProps<SVGSVGElement> {
  name: Icons
  title?: string
}

export function Icon({ name, title, ...props }: IconProps) {
  return (
    <svg role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} {...props}>
      {title && <title>{title}</title>}
      <use href={spritemap.href(name)} />
    </svg>
  )
}
