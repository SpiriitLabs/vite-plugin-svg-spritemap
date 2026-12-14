# Variables

When an icon is inlined into your CSS as a data URI (the SVG written directly inside a `url()`), its colors and stroke widths are fixed. They are whatever the `.svg` file contains. If you want the same icon in three colors, you normally need three files.

Variables solve this. You mark a value in the SVG as themable once, then change it wherever you use the icon.

## The short version

In the SVG, write a standard CSS `var()` where a value should be themable:

```xml
<svg viewBox="0 0 24 24">
  <path fill="var(--color, #fff)" stroke-width="var(--weight, 2)" d="…"/>
</svg>
```

The file is still a normal SVG. `var()` is valid CSS, so editors and optimizers leave it alone. Opened on its own, the icon uses the default, `#fff`.

In a stylesheet, pass the new value to the mixin:

::: code-group
```scss [SCSS]
.alert         { @include sprite.sprite('alert'); }
.alert--danger { @include sprite.sprite('alert', $variables: ('color': #f00)); }
```

```styl [Stylus]
.alert
	sprite('alert')
.alert--danger
	sprite('alert', $variables: { 'color': #f00 })
```

```less [Less]
.alert         { .sprite('alert'); }
.alert--danger { .sprite('alert', @variables: 'color' '#f00'); }
```
:::

In markup, set the custom property in your CSS. The browser does the rest:

```css
.icon--danger { --color: #f00; }
```

```html
<svg class="icon icon--danger"><use href="/__spritemap#sprite-alert"></use></svg>
```

These are two different mechanisms. Which one you get depends on how you use the icon: see [Runtime or compile time?](#which-path-applies)

## Declaring a variable

Write `var(--name, default)` where you want a themable value. The name of the variable is the custom property without its `--`. The icon above declares two variables, `color` and `weight`.

- **Names** start with a letter, followed by letters, digits, `-` or `_`. A `var()` with any other name is left as it is, and the plugin warns.
- **The default is optional.** Without one, as in `var(--color)`, the value is empty. The attribute is then invalid, so the element inherits the value from its parent.
- **A default can contain commas and parentheses.** Only the first comma outside parentheses separates the name from the default, so `var(--shadow, rgba(0,0,0,.5))` works.
- **One attribute can hold several variables**, as in `stroke-dasharray="var(--a, 2) var(--b, 4)"`.
- **You can reuse a name** in several attributes and elements. Give it the same default each time. If two defaults differ, the plugin uses the first one and warns.

A few rarer rules are listed in [Variables in depth](/guide/variables-in-depth#less-common-rules).

::: tip `currentColor` only follows your text color through `<use>`
`fill="var(--color, currentColor)"` is a common pairing. Through a `<use>`, the icon takes the color of the text around it until you set `--color`.

It doesn't work in a data URI. A data URI is a separate document, so `currentColor` there is that document's own default color, and the icon is painted black. When the icon is inlined in your CSS, pass the color through the variable.
:::

### Where a `var()` can go

Most of the time, you put a `var()` in a presentation attribute such as `fill` or `stroke`. Two other places work too, and each one lets you theme something an attribute can't:

| Where | Use it for |
| --- | --- |
| A presentation attribute | `fill`, `stroke`, `stroke-width`, anything that exists as an attribute |
| A `style` attribute | properties that have no attribute, such as `mix-blend-mode` and `transform-origin` |
| A `<style>` element | states and media queries, such as `:hover` and `@media` |

```xml
<svg viewBox="0 0 24 24">
  <style>.alert-shape:hover { fill: var(--hover, #f00) }</style>
  <path class="alert-shape" d="…" style="mix-blend-mode:var(--blend, normal)"/>
</svg>
```

A variable in a `style` attribute works like one in any other attribute, and you override it the same way. Keep in mind that a `style` attribute wins over a presentation attribute, as it always does in CSS.

A `<style>` element is kept by the optimizers, so it reaches the spritemap. It also applies inside a data URI, so the mixin can replace its variables too.

::: warning A `<style>` rule applies to every icon
In the spritemap, a rule in a `<style>` element isn't limited to its own icon. It applies to every icon with a matching element, whether the rule holds a variable or not. That's why the class above is named after the icon. See [Styles inside an icon](/guide/styles-inside-an-icon).
:::

## Runtime or compile time? {#which-path-applies}

A variable can be themed in two ways. You don't pick one: it depends on how you use the icon.

| How the icon is used | Theming |
| --- | --- |
| `<use>`, external or inlined | at runtime, with CSS custom properties |
| `?use` component | at runtime, since it renders a `<use>` |
| Generated stylesheet (`background` / `mask`) | at compile time, with `$variables` / `@variables` |
| `<img src="…#sprite-alert-view">`, and `?view` | none, the default is used |
| `background-image: url('…#sprite-alert-view')`, and `$type: 'fragment'` | none, the default is used |

Why the difference? The browser renders an `<img>`, a CSS `background-image` and a data URI as separate documents. The CSS of your page can't reach inside them, so a `var()` there always falls back to its default.

For the generated stylesheet, the plugin works around this. It writes the defaults into each data URI, and the mixin replaces them with your values when your CSS is compiled.

## Theming at runtime with `<use>`

The spritemap keeps each `var()` as you wrote it, so it stays a real CSS custom property. Set it on the `<use>` element or on any element above it, and the browser applies it:

```css
.icon          { --color: #333; }
.icon--danger  { --color: #f00; --weight: 3; }
```

```html
<svg class="icon"><use href="/__spritemap#sprite-alert"></use></svg>
<svg class="icon icon--danger"><use href="/__spritemap#sprite-alert"></use></svg>
```

This works because custom properties are inherited, and a `<use>` passes inherited properties on to the icon it draws. A normal external reference is enough: the spritemap doesn't have to be inlined in the page.

You don't need anything else. No generated stylesheet, no mixin, and no list of values to prepare at build time.

## Overriding from the mixin

The mixin takes your values in `$variables`: a map in SCSS and Stylus, a list of pairs in Less. A variable you don't override keeps its default.

::: code-group
```scss [SCSS]
@use './spritemap' as sprite;

.alert         { @include sprite.sprite('alert'); }
.alert--danger { @include sprite.sprite('alert', $variables: ('color': #f00)); }
.alert--bold   { @include sprite.sprite('alert', $variables: ('color': #f00, 'weight': 3)); }
```

```styl [Stylus]
@import './spritemap'

.alert
	sprite('alert')
.alert--danger
	sprite('alert', $variables: { 'color': #f00 })
.alert--bold
	sprite('alert', $variables: { 'color': #f00, 'weight': 3 })
```

```less [Less]
@import './spritemap';

.alert         { .sprite('alert'); }
.alert--danger { .sprite('alert', @variables: 'color' '#f00'); }
.alert--bold   { .sprite('alert'; @variables: 'color' '#f00', 'weight' 3); }
```
:::

`$variables` is the last argument, so you can combine it with the others:

::: code-group
```scss [SCSS]
.alert--mask {
  @include sprite.sprite('alert', $include-size: true, $mode: 'mask', $variables: ('color': #f00));
}
```

```styl [Stylus]
.alert--mask
	sprite('alert', $include-size: true, $mode: 'mask', $variables: { 'color': #f00 })
```

```less [Less]
.alert--mask {
  .sprite('alert', @include-size: true, @mode: 'mask', @variables: 'color' '#f00');
}
```
:::

::: warning In Less, variables are a list of pairs
Less has no map syntax, so you write the variables as `'name' value` pairs separated by commas.

- **Separate the mixin arguments with `;`** as soon as you pass more than one pair. Otherwise, Less reads the comma between two pairs as the start of a new argument. Write `.sprite('alert'; @variables: 'color' '#f00', 'weight' 3)`. With a single pair, `,` and `;` both work.
- **Quote the names.**
- **Quote a value that contains a comma.** Without quotes, Less reads what follows the comma as the next pair, and it has no `@warn` to tell you. `'font' Arial, sans-serif` only substitutes `Arial`. Write `'font' 'Arial, sans-serif'`.
- **A value that contains a space works both ways**, quoted (`'dash' '2 4'`) or not (`'dash' 2 4`). Everything after the name is read as one value.
:::

### What a value can contain

The mixin writes your value into the data URI of the icon. A plain value works as written: a color such as `#f00`, a number, a length. Characters that would break the URI (`#`, `%`, quotes, `&`) are escaped for you.

A data URI is a separate document, cut off from your page. Because of that, three kinds of value don't behave as you might expect:

- **`var()` and `url()` can't see your page.** Pass the final value instead.
- **`currentColor` paints black.** Pass the color itself.
- **A `;` or a `}` still ends a declaration.** Don't count on them staying literal.

[Variables in depth](/guide/variables-in-depth#what-a-value-can-contain) explains each case.

### What it costs

The mixin does its work **at compile time**. Each call gets its own copy of the icon, with your values already written in. Nothing is left for the browser to resolve, so it works everywhere. You pay for it in CSS size:

- Every themed call adds one more copy of the icon to your CSS.
- An icon that declares variables takes about twice the room of a plain one in the generated stylesheet.

An icon that declares no variable costs nothing extra. See [Variables in depth](/guide/variables-in-depth#what-it-costs) for the details.

## Language support

| Language | Support |
| --- | --- |
| `scss` | full |
| `styl` | full |
| `less` | full, but a list of pairs instead of a map, and no warnings |
| `css` | defaults only, since there is no mixin to pass values to |

The three preprocessors produce the same icon. They differ in what they can tell you: SCSS and Stylus warn about a mistake such as an unknown variable name, and Less can't. See [How the languages differ](/guide/variables-in-depth#how-the-languages-differ).

## Disabling

```ts
VitePluginSvgSpritemap('./src/icons/*.svg', {
  variables: false
})
```

With `variables: false`, the plugin parses nothing and generates no defaults map. Every `var()` stays as you wrote it, everywhere:

- The spritemap can still be themed at runtime through `<use>`.
- A data URI shows the default.
- The mixin keeps working, and warns if you still pass `$variables`.

Only the compile-time substitution goes away.

To turn the feature off, use this option, not [`styles.include`](/options/styles#styles-include). An `include` entry only says which declarations the stylesheet holds. Removing `'data'` from it would also remove the sprites map, and the mixin needs that map to find an icon.

See [`variables`](/options/#variables) and [`variables.spritemap`](/options/#variables-spritemap) for the full option reference.
