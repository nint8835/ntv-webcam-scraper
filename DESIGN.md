---
name: NTV Webcam Archive
description: A coastal logbook of Newfoundland webcam coverage and captures.
colors:
  midnight: oklch(12.9% 0.042 264.695)
  panel: oklch(20.8% 0.042 265.755)
  divider: oklch(27.9% 0.041 260.031)
  stripe: oklch(37.2% 0.044 257.287)
  border: oklch(44.6% 0.043 257.281)
  muted: oklch(70.4% 0.04 256.788)
  copy: oklch(86.9% 0.022 252.894)
  count: oklch(92.9% 0.013 255.508)
  ink: oklch(96.8% 0.007 247.896)
  deep: oklch(39.1% 0.09 240.876)
  sound: oklch(50% 0.134 242.749)
  bay: oklch(58.8% 0.158 241.966)
  surf: oklch(74.6% 0.16 232.661)
  sky: oklch(82.8% 0.111 230.318)
  glint: oklch(90.1% 0.058 230.902)
  gap: oklch(75% 0.183 55.934)
  warning: oklch(83.7% 0.128 66.29)
  selected: oklch(87.9% 0.169 91.605)
  recent: oklch(76.5% 0.177 163.223)
  failure: oklch(71.2% 0.194 13.428)
typography:
  display:
    fontFamily: '-apple-system, BlinkMacSystemFont, ''Segoe UI'', Roboto, ''Helvetica Neue'', ''Noto Sans'', Arial, sans-serif, ''Apple Color Emoji'', ''Segoe UI Emoji'', ''Segoe UI Symbol'', ''Noto Color Emoji'''
    fontSize: clamp(1.875rem, 3.7vw, 2.875rem)
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: '-0.025em'
  headline:
    fontFamily: '-apple-system, BlinkMacSystemFont, ''Segoe UI'', Roboto, ''Helvetica Neue'', ''Noto Sans'', Arial, sans-serif, ''Apple Color Emoji'', ''Segoe UI Emoji'', ''Segoe UI Symbol'', ''Noto Color Emoji'''
    fontSize: 1.25rem
    fontWeight: 700
    lineHeight: 1.75rem
    letterSpacing: '-0.025em'
  title:
    fontFamily: '-apple-system, BlinkMacSystemFont, ''Segoe UI'', Roboto, ''Helvetica Neue'', ''Noto Sans'', Arial, sans-serif, ''Apple Color Emoji'', ''Segoe UI Emoji'', ''Segoe UI Symbol'', ''Noto Color Emoji'''
    fontSize: 1.125rem
    fontWeight: 600
    lineHeight: 1.75rem
    letterSpacing: '-0.025em'
  body:
    fontFamily: '-apple-system, BlinkMacSystemFont, ''Segoe UI'', Roboto, ''Helvetica Neue'', ''Noto Sans'', Arial, sans-serif, ''Apple Color Emoji'', ''Segoe UI Emoji'', ''Segoe UI Symbol'', ''Noto Color Emoji'''
    fontSize: 1rem
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: '-apple-system, BlinkMacSystemFont, ''Segoe UI'', Roboto, ''Helvetica Neue'', ''Noto Sans'', Arial, sans-serif, ''Apple Color Emoji'', ''Segoe UI Emoji'', ''Segoe UI Symbol'', ''Noto Color Emoji'''
    fontSize: 0.875rem
    fontWeight: 500
    lineHeight: 1.25rem
  axis:
    fontFamily: '-apple-system, BlinkMacSystemFont, ''Segoe UI'', Roboto, ''Helvetica Neue'', ''Noto Sans'', Arial, sans-serif, ''Apple Color Emoji'', ''Segoe UI Emoji'', ''Segoe UI Symbol'', ''Noto Color Emoji'''
    fontSize: 0.75rem
    fontWeight: 500
    lineHeight: 1rem
rounded:
  xs: 0.125rem
  sm: 0.25rem
  lg: 0.5rem
  2xl: 1rem
  full: 9999px
spacing:
  '1': 0.25rem
  '2': 0.5rem
  '3': 0.75rem
  '4': 1rem
  '5': 1.25rem
  '6': 1.5rem
  '8': 2rem
  '0.75': 0.1875rem
  '1.5': 0.375rem
components:
  button-primary:
    backgroundColor: '{colors.sky}'
    textColor: '{colors.midnight}'
    rounded: '{rounded.lg}'
    padding: 0 1.25rem
  button-primary-hover:
    backgroundColor: '{colors.glint}'
  viewer-control:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.ink}'
    rounded: '{rounded.lg}'
    padding: 0 0.75rem
  lookup:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.ink}'
    rounded: '{rounded.lg}'
    height: 2.75rem
    padding: 0 0.5rem
  archive-link:
    textColor: '{colors.sky}'
  group-count:
    backgroundColor: '{colors.divider}'
    textColor: '{colors.copy}'
    rounded: '{rounded.full}'
    padding: 0.125rem 0.625rem
  legend:
    size: 0.875rem
    rounded: '{rounded.xs}'
  camera-card:
    backgroundColor: '{colors.panel}'
    textColor: '{colors.ink}'
    rounded: '{rounded.2xl}'
    padding: 1rem
  minute-count:
    backgroundColor: '{colors.sky}'
    textColor: '{colors.midnight}'
    rounded: '{rounded.xs}'
    height: 1.5rem
  button-access:
    backgroundColor: '{colors.sky}'
    textColor: '{colors.midnight}'
    rounded: '{rounded.lg}'
    width: 100%
---

# Design System: NTV Webcam Archive

## Overview

**Creative North Star: "The Coastal Logbook"**

The lighthouse marks the archive entrance. A low coastline sits beside the introduction, leaving the rest of the page to the records. The mood is calm, precise and local.

Each camera reads like a logbook entry. The place name comes first, followed by the number of captures and the dates they span. Aligned columns let the eye follow a gap from one row to the next. When a photograph opens, the surrounding grid dims and its time stays visible.

**Key Characteristics:**
- Flat, bordered slate panels with compact controls.
- Tabular figures and fixed time axes.
- A shared coverage scale for months and hours, with separate minute counts.

## Colors

Clear Sky stands out against Midnight Slate. Warm accents identify gaps, selection and messages. The tokens use Tailwind’s OKLCH values from the installed theme. The coverage thresholds live in `frontend/src/coverage.ts`.

### Primary

Use Clear Sky for links, primary fills, control focus and positive minute counts. Glint lightens hovered primary buttons and marks the selected day at 70% opacity.

| Monthly or hourly coverage | Fill |
| --- | --- |
| Exactly 0% | Signal Orange |
| Above 0% through 25% | Deep Water |
| Above 25% through 50% | Sound |
| Above 50% through 75% | Bay |
| Above 75% and below 100% | Surf |
| Exactly 100% | Clear Sky |

### Secondary

Lantern outlines the selected hour. Sea Glass identifies recently active cameras. Wild Rose draws a dashed border around failed month requests. Apricot carries access errors.

### Neutral

Midnight Slate surrounds Harbour Slate panels. Breakwater separates panels and fills empty minutes. Alternate 3px of Breakwater with 1px of Wet Stone at 135° for periods outside the recorded range. Granite outlines controls. Snow carries titles, Frost emphasizes totals, Cloud labels fields and Sea Mist carries dates, hints and historical status.

**The Recorded Range Rule.** Only a measured zero gets Signal Orange. Hatch periods outside the recorded range, pulse pending months in Breakwater when motion is allowed, and outline failures with a dashed border.

## Typography

Use the system sans stack throughout. Keep the same face for numbers and enable tabular figures on summaries, grids and viewer captions. The hierarchy follows Tailwind’s size steps with a fluid introduction.

| Role | Size / line height at a 16px root | Weight |
| --- | --- | --- |
| Introduction | 30–46px at 3.7vw / 1.25 | 700 |
| Camera page | 30px, 36px at sm, 48px at lg / 1.25 | 700 |
| Section | 20/28px, then 24/32px at sm | 700 |
| Camera card | 18/28px, then 20/28px at sm | 600 |
| Body and lookup values | 16/24px | 400 |
| Field labels and links | 14/20px | 500 and 600 |
| Grid axes | 12/16px | 500 |

Tighten the first four roles by 0.025em. Let long camera names wrap anywhere. The introduction uses relaxed 15px copy, increasing to 16px at lg.

## Layout

Center the header and main column at 92% width, capped at 72.5rem (1160px). Use a 4px base step, 12px between form controls, 20px between panels and 40px between camera groups.

| Starting width | Change |
| --- | --- |
| Base | Stack cards. Put date and hour side by side between full-width camera and submit rows. Limit the scrolling hour panel to 45svh. |
| sm (40rem) | Increase header height from 64 to 72px. Place camera, date and hour together. Allow 55vh for hours. |
| 900px | Arrange camera cards in two columns. |
| lg (64rem) | Move submit onto the field row and place the legend beside its guide. |
| 1060px | Give minute detail a 344px column, sticky 16px from the top. Allow 78vh for hours. |

## Elevation & Depth

Panels use a 1px border and a change in tone. There are no drop shadows. The header uses Harbour Slate at 70% opacity. Sticky hour labels use an opaque panel fill with a matching 4px ring to hide passing cells. The native dialog dims the page with Midnight Slate at 85% opacity.

## Shapes

Use 16px corners for panels and the clipped introduction, 8px for fields and buttons, 4px for month and hour cells, and 2px for minute cells and legend swatches. Circular status marks and pill-shaped totals sit beside group names.

## Components

### Navigation and introduction

The lighthouse and archive name link home. API docs sits opposite. Use Clear Sky links with a hover underline offset by 4px for navigation and retries. The introduction blends Harbour Slate into Deep Water toward the lower right. Anchor the decorative coast there, reserving 112px below mobile copy. At sm, text takes 60% and artwork takes 45% up to 32rem.

### Lookup and buttons

Start with a full-width camera select. Selecting a camera reveals date, hour and Show coverage. Keep hour and submit disabled until a date is present. Carry the chosen date and hour across camera changes and offer Clear date. Fields are 44px tall with 8px horizontal padding. Primary buttons have a 44px minimum height and dark text. Show coverage uses 20px horizontal padding.

Enabled fields and viewer controls gain a Clear Sky border on hover. Lookup and dialog focus uses a 2px Clear Sky outline with 2px offset. Disabled lookup fields use 60% opacity, lookup buttons and viewer controls 50%, and the access submit button 70%.

### Camera directory

Pair each group heading with a 10px status dot, a 4px ring at 15% opacity and a count pill. Cards use 16px padding, increasing to 24px at sm. Keep the capture total and date range above the grid. Break between them on small screens.

### Coverage grids

Label all six legend bands and the hatch. Repeat the monthly percentage, count and any partial range endpoints under the month heading. Use day, abbreviated month and year for capture dates. Reserve 36px for the year. Below sm, use two rows of six months with 44px-tall touch targets including the labels. At sm, use one row of 12 months with shared labels. Keep fills 26px tall.

Hourly rows reserve 40px for the day and keep 24 local hours across a minimum grid width of 688px. Use 24px cells with 4px gaps. Scroll inside the panel with sticky axes. Show a horizontal scroll hint when hours overflow. Show arrow-key help on keyboard focus in both hour and minute grids. Arrow keys move among adjacent linked hours. Hover and keyboard focus outline linked cells by 2px with 1px offset. A 1px ring tracks the day and a 2px Lantern outline marks the hour.

### Minute detail and viewer

Use a table with six rows of ten minutes, a 24px label column, 24px-tall cells and 3px gaps. Give each cell an accessible local time and count or range status. Show positive counts as buttons with bold dark figures. Arrow keys move between recorded minutes. Leave measured zeros blank and hatch minutes outside the recorded range. An empty day or hour offers nearby captures. Failed requests pair an alert with Try again.

Keep the date, hour, camera, local time, total and percentage together. Show the recorded interval for partial hours. Selecting a count opens the first capture in that minute, including after key entry. Place the lock and View captures action below the counts. Explain key retention before submission. Open the lock when a key is present and offer Forget key. On close, release the images and keep the last timestamp for Resume until the hour changes or access ends. An empty result offers Back to hourly coverage.

Use the same day, abbreviated month and year in the minute panel and viewer. The centered dialog leaves 16px on each side and grows from a 28rem key form to a 64rem viewer. Keep the camera and Newfoundland time above the photograph. Fit the whole image within a 16:9 area capped at 60dvh. Put the timestamp, minute selector and Previous/Next controls below it. Disable navigation at either end.

## Do's and Don'ts

### Do:
- **Do** keep all 24 local hour columns visible through scrolling, including on daylight saving transition days.
- **Do** include the period and coverage state in each month or hour cell’s accessible label.
- **Do** preserve partial readings with `<0.1%` and `>99.9%` at the extremes.

### Don't:
- **Don't** use a blank minute to represent a pending or failed request.
- **Don't** replace the coverage fill when selecting an hour. Keep the 2px outline.
- **Don't** treat a recent capture as proof that a camera is live.
