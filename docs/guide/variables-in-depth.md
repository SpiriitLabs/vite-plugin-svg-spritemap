# Variables in depth

The [Variables guide](/guide/variables) covers what you need day to day. This page holds the rest: the rarer rules, and what the mixin does with the values you pass. Come here when something doesn't behave as you expect.

## Less common rules

### A missing default is not a conflict

When a name appears once with a default and once without, the plugin uses the default for both and doesn't warn:

```xml
<path fill="var(--color)" stroke="var(--color, #fff)" d="…"/>
```

Both are substituted with `#fff`.

### Avoid `___` in your ids and class names

The plugin and the mixins replace variables as plain text. Before your value is written in, `var(--color, red)` becomes the token `___color___`. If the same icon holds an `id="___color___"`, that id is replaced along with it.

### `var()` in any letter case

CSS function names aren't case-sensitive, so `VAR(--color, #fff)` is picked up like `var(--color, #fff)`.

A function whose name only ends in `var`, such as `myvar(…)`, isn't a `var()` and is left alone.

### Rules in a `<style>` element are read as text

The plugin never parses the CSS inside a `<style>` element. It only looks for `var()` in the text. This has two consequences:

- The plugin doesn't know which elements a rule matches. That stays up to the browser.
- A `var()` written in a selector is replaced like one in a declaration.

## What a value can contain

The mixin writes the value you pass into the data URI of the icon. A data URI is a separate document, cut off from your page. Almost any value goes through untouched, with three exceptions.

### `var()` and `url()`

Neither can see your page from inside the data URI:

- A `var()` falls back to its own default. It never reads your custom property.
- A `url(#id)` points inside the icon itself, where the ids are the ones the optimizer chose.

```scss
// Always red, whatever --brand is on your page
@include sprite.sprite('alert', $variables: ('color': var(--brand, red)));
```

Pass the final value instead. The SCSS and Stylus mixins warn when a value holds a `var()` or a `url()`.

### `currentColor`

`currentColor` paints black, for the same reason: inside the data URI, it is that document's own default color. Pass the color itself.

The mixins don't warn about this one. A check for the word would also catch a harmless name that merely contains it.

### Semicolons and closing braces

Escaping keeps the data URI valid. It doesn't stop a `;` or a `}` from ending a CSS declaration:

```scss
@include sprite.sprite('alert', $variables: ('color': 'red;stroke:blue'));
```

In an icon that writes `style="fill:var(--color, #fff)"`, this compiles to `style="fill:red;stroke:blue"`, which quietly adds a declaration. It's harmless with your own values, but don't count on these characters staying literal.

### Everything else is escaped for you

A `#`, a `%`, a quote or an `&` is encoded so the URI stays valid. The three languages do it the same way, so you write `#f00` as it is.

### A literal backslash

You rarely need one, and it takes some care.

The data URI sits inside a `url("…")`, which is a CSS string. In a CSS string, a raw `\` starts an escape sequence: `"\2014"` would arrive as an em dash, and `"\g"` would lose its backslash.

The plugin encodes the backslash to prevent that, but only once the backslash reaches it. Your preprocessor resolves the escapes of its own strings first. So the way to write one depends on the language:

| SCSS | Stylus | Less |
| --- | --- | --- |
| `'\\2014'` | `'\2014'` | `'\2014'` |

## How a default differs from a value you pass

A default written in the SVG goes through the same steps as a value you pass. There are three differences.

### It is escaped one step less

The SVG source already writes an `&` or a `<` as an entity, so the plugin doesn't escape it again.

For example, `var(--font, &quot;Fira Sans&quot;, serif)` renders as `"Fira Sans", serif`. That holds whether you override another variable of the icon or not.

### A `url(#id)` default works

A `url(#id)` you pass doesn't work, but one written as a default does. The default goes through the optimizer with the rest of the icon. When `cleanupIds` renames the element, it renames the reference with it, so the reference still resolves.

The plugin only warns about a default that points at an external file, since a data URI can't load one.

### It is normalized

- **A run of whitespace becomes a single space.** A default wrapped over several lines still resolves to one value.
- **A quote, single or double, becomes an entity.** A data URI delimits every attribute with `'`, so a raw quote would end the attribute early.

The plugin does this the same way everywhere a default ends up, including with [`variables.spritemap: 'resolve'`](/options/#variables-spritemap). Thanks to that, overriding one variable never changes how the other variables of the icon render.

## What it costs

The mixin substitutes **at compile time**. Each call gets its own copy of the icon, with the values already written in. Nothing is resolved in the browser, so it works everywhere. You pay for it in CSS size, in two places:

- **In your compiled CSS.** Every themed call adds one more copy of the icon.
- **In the generated stylesheet.** An icon that declares variables carries a second data URI. It is the template the mixin writes your values into: the same icon, with each `var()` replaced by a `___name___` token. The entry of that icon is about twice the size of a plain one.

An icon that declares nothing costs nothing:

- It has no template URI.
- In SCSS and Stylus, it has no entry in the defaults map. When no icon declares a variable, the map isn't written at all.

Only the mixin reads the template URI. If [`styles.include`](/options/styles#styles-include) leaves `'mixin'` out, the template URI is left out too.

## How the languages differ

Once the data URI is decoded, the three preprocessors produce a byte-identical document. They differ in what they can tell you.

### SCSS and Stylus warn

They warn when:

- you pass a variable the icon doesn't declare (the warning lists the ones it does)
- you pass `$variables` for an icon that declares none
- you pass `$variables` together with `$type: 'fragment'`
- a value you pass holds a `var()` or a `url()`

In each case the variable is ignored, or written as is for the last one, and your build goes on.

### Less can't warn

Less has no `@warn`, so the same mistakes go unnoticed:

- An unknown variable name does nothing.
- Variables passed alongside `@type: 'fragment'` are ignored.

### The defaults map is not the same

The defaults map is where the generated stylesheet lists the default of each variable, icon by icon.

- **Less** can't test whether a variable exists. Its defaults map therefore has an entry for every sprite, with a `0` for the ones that declare nothing. For those, the mixin falls back to the untouched icon.
- **SCSS and Stylus** read a missing entry as an empty map, and warn from there. Their map only lists the icons that declare something, and it isn't written at all when no icon does.
