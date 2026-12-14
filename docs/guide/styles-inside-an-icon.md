# Styles inside an icon

An icon can carry its own `<style>` element. It is the only way to give an icon a state or a media query:

```xml
<svg viewBox="0 0 24 24">
  <style>.alert-shape:hover { fill: #f00 }</style>
  <path class="alert-shape" d="…"/>
</svg>
```

The plugin keeps that `<style>` element in the spritemap. Before you rely on one, here is what to know.

## A rule applies to every icon

The spritemap is a single SVG document. A `<style>` element styles the whole document, wherever it sits, even inside a `<symbol>`. So a rule from one icon applies to **every** icon that has a matching element.

This matters because editors such as Illustrator export generic class names, like `.cls-1` or `.st0`, and they are the same from one file to the next:

```xml
<!-- arrow.svg -->
<svg viewBox="0 0 24 24">
  <style>.cls-1 { fill: red }</style>
  <path class="cls-1" d="…"/>
</svg>

<!-- check.svg -->
<svg viewBox="0 0 24 24">
  <style>.cls-1 { fill: green }</style>
  <path class="cls-1" d="…"/>
</svg>
```

Once both icons are in the spritemap, the two rules target the same class, and the one that comes last wins for both icons.

To avoid this, name each class after its icon, as `.alert-shape` does above. Don't count on the `<symbol>` to contain a rule.

## Ids are renamed for you

Ids don't have this problem. In the spritemap, every id inside an icon becomes `<symbol id>__<id>`. An id `a` in the `alert` icon becomes `sprite-alert__a`.

Every reference to it follows: `url(#a)`, `href="#a"`, and an `#a` selector in the icon's `<style>`. Two icons can therefore each have a gradient or a clip path named `a`.

Classes are not renamed. That's why they need a unique name.

## The generated stylesheet is not affected

The [generated stylesheet](/guide/styles) inlines each icon in its own data URI. A data URI is a separate document, so a rule in one icon can't reach another icon.

## Dev and build can differ with `injectSvgOnDev`

Normally, your page reaches the spritemap through a URL, as a `<use>` does. The rules then stay inside the spritemap document and can't touch your page.

It's different when the spritemap is inlined in your HTML. Its `<style>` elements become stylesheets of your page, and they restyle anything they match, your own elements included.

[`injectSvgOnDev`](/options/#injectsvgondev) does exactly that, in dev only. So a rule can behave one way in dev and another way in the build. It's one more reason to name each class after its icon.

## Making the values themable

To make a value in such a rule overridable wherever the icon is used, see [Where a `var()` can go](/guide/variables#where-a-var-can-go).
