# Spec Delta

## Purpose

Gives the notifier a recognizable icon in browser tabs and in its README.

## ADDED Requirements

### Requirement: Favicon routes
The system SHALL answer GET `/favicon.svg` and GET `/favicon.ico` with status 200, the app icon as the body, `Content-Type: image/svg+xml` and `Cache-Control: public, max-age=86400`, without requiring any credentials.

#### Scenario: SVG favicon
- **WHEN** a client sends GET `/favicon.svg` without an Authorization header
- **THEN** the response status is 200, the `Content-Type` is `image/svg+xml` and the body is an `<svg` document

#### Scenario: Default favicon path
- **WHEN** a client sends GET `/favicon.ico` without an Authorization header
- **THEN** the response status is 200, the `Content-Type` is `image/svg+xml` and the body is the same icon

#### Scenario: Cached
- **WHEN** a client sends GET `/favicon.svg`
- **THEN** the `Cache-Control` header is `public, max-age=86400`

### Requirement: Swagger UI keeps the Swagger icon
The system SHALL link Swagger's default favicons (`https://cdn.jsdelivr.net/npm/swagger-ui-dist/favicon-32x32.png` and `favicon-16x16.png`) in the `<head>` of the Swagger UI page, and not the app icon.

#### Scenario: Swagger icon on the docs page
- **WHEN** docs are enabled and a client on localhost sends GET `/docs`
- **THEN** the response status is 200, the page links both Swagger favicons
- **AND** the page does not reference `/favicon.svg`

### Requirement: Icon carries no embedded metadata
The system SHALL serve the icon without the C2PA metadata of the source file.

#### Scenario: No C2PA manifest
- **WHEN** a client sends GET `/favicon.svg`
- **THEN** the body contains neither `<metadata` nor `c2pa`

### Requirement: Favicon routes are not documented
The system SHALL leave `/favicon.svg` and `/favicon.ico` out of the OpenAPI document.

#### Scenario: Absent from the document
- **WHEN** docs are enabled and a client on localhost sends GET `/docs-json`
- **THEN** `paths` has no `/favicon.svg` or `/favicon.ico` entry
