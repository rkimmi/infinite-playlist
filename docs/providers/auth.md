# Music provider tokens: Provider access via login vs via explicit authorisation

To call a music provider's API on a user's behalf we need an authorised token for that user. There are two places that token can come from:

1. **From a login.** Signing in with an OAuth login that includes authorisation to a music library, (e.g; signing with Tidal, Spotify). Here we reuse the existing token stored in the `account` table for music library authorisation.
2. **From authorising explicitly.** Needed when a login provider does not grant music library access (e.g; Login with email, or Apple OAuth), or if the user wants to authorise a music provider that differs from their login provider. 

All music provider authorisation information is stored within the `provider_authorisation` table. This stores one row per user -> provider pair.

Its `token_source` column (either `login_account` or `stored`) signals where to the token can be fetched from:

`token_source: login_account`: the provider's authorisation token should be fetched from the `account` table via foreign key `account_id`. This is the same token used for login/authentication (via OAuth that additionally grants music library access).

`token_source: stored`: the provider's authorisation token should be present in `stored_token`, and is separate from the users login/authentication token. 

## provider_authorisation schema
Links a user to their authorised music providers. A new row is created for each user authorised music provider. No row exists for users who have no linked music provider.

| Column         | Type        | Constraints                                  | Use                                                                                                                           |
| -------------- | ----------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `id`           | `text`      | PK, default random UUID                      | Row identifier.                                                                                                               |
| `user_id`      | `text`      | required, FK → `user.id`                     | Ties provider authorisation to a user.                                                                                        |
| `provider`     | `text`      | required, must be valid typed music provider | Names provider.                                                                                                               |
| `token_source` | `text`      | required`login_account` \| `stored`          | Where the token comes from, and so which of the next two columns is set.                                                      |
| `account_id`   | `text`      | nullable, FK → `account.id`                  | For  rows where `token_source` is`login_account` rows. Authorisation lives within authentication token in the account table . |
| `stored_token` | `text`      | nullable                                     | For  rows where `token_source` is`stored` Holds the provider authorisation token, encrypted with auth secret.                 |
| `created_at`   | `timestamp` | not null, defaults to UTC now                | When the provider was first authorised.                                                                                       |
| `updated_at`   | `timestamp` | not null, defaults to UTC now, set on update | When the row last changed, e.g. a new stored token.                                                                           |

Table constraints:

- `unique (user_id, provider)`: at most one `provider_authorisation` row per provider for a user. 
- Check on `token_source`: a row with `token_source: login_account` has `account_id` set and `stored_token` is null. A row with `token_source: stored` has `stored_token` set and `account_id` null. Each row has exactly one place to get its token from: `stored_token`, or `account.token`

## Account hook - Providers registered on login:
`provider_authorisation` entries with `token_source: login_account` are written by a better-auth database hook `authoriseFromLoginAccount()` when the login is also a music provider. This hook is registered on the `account` table; better-auth writes an `account` row whenever a user signs in or links an OAuth provider, and the hook runs after each of those writes.

Set in `packages/auth/auth.ts`:

```ts
databaseHooks: {
  account: {
    create: { after: authoriseFromLoginAccount },
    update: { after: authoriseFromLoginAccount },
  },
},
```

In the case there is no `AUTH_TO_MUSIC_PROVIDER` mapping for the login provider (i.e `apple`, `email`), no `provider_authorisation`  row is created on login. See section 'Providers registered by user, after login' below.

In the case of a `conflict` (row already exists), the provider is left unchanged. 

Authorising an additional music provider that doubles as a login provider re-use the same login path, and links the users auth accounts via better-auth `linkSocial`. The provider rows are then written by the same `authoriseFromLoginAccount` hook.

The token stays on the `account` row, and better-auth refreshes it when it expires.

Note: There is no current UI support to disconnect a user's provider/remove a row from the `provider_authorisation` table. The authorisation tokens (encrypted) do expire, however. 

### Merging accounts: When the login is registered to another user

If the user authorises Spotify or Tidal (using OAuth) but those providers are used as a login provider for another user account, `linkSocial` fails and the user is offered to merge accounts. 
When the link fails, better-auth's `validateUserInfo` hook sets an encrypted `account_merge` cookie naming both users. Merging moves the other user's logins, authorisations and sessions onto the signed-in user, then deletes the other user.

```mermaid
flowchart TD
    Authorise["Logged-in user authorises a music provider that is also a login provider, e.g;Spotify/Tidal"] --> Owned{"Login already<br/>belongs to another user?"}
    Owned -->|no| Authorised(["Login method added to the user<br/>and music provider authorised"])
    Owned -->|yes| Prompt["Merge accounts? modal"]
    Prompt -->|Not now| Unchanged(["Still signed in as yourself,<br/>provider not linked"])
    Prompt -->|Merge accounts| Merge["POST /api/account/merge<br/>merges the provider's user into this one"]
    Merge -->|success| Merged(["Accounts merged"])
    Merge -->|failure| Failed(["Error shown in the Merge accounts modal,<br/>nothing changed"])
```

When linking fails, `linkSocial` redirects back to the page with `link_provider=<provider>&error=<code>`, and `ProviderLinkModal` opens the merge prompt for `account_already_linked_to_different_user`, or a "Couldn't connect" modal with the reason for any other error. To see a modal without going through a provider, open e.g. `/sync-spike?link_provider=spotify&error=account_already_linked_to_different_user`.

## Unlinking providers

Not yet supported.

## Providers registered by user, after login:

For providers whose OAuth login doesn't grant music access, provider authorisation must be created through `POST /api/music/:provider/token`. This endpoint handles creating `provider_authorisation` entries for the user with `token_source: stored`, and writes the encrypted token to `stored_token` directly. Currently this flow serves only Apple Music. 
## Example rows

One user (`u_1`) who signed in with Spotify, then linked Tidal, then authorised Apple Music:

| `user_id` | `provider`    | `token_source`  | `account_id`  | `stored_token` | How it got there                                                                                                     |
| --------- | ------------- | --------------- | ------------- | -------------- | -------------------------------------------------------------------------------------------------------------------- |
| `u_1`     | `spotify`     | `login_account` | `acc_spotify` | null           | Signed in with Spotify. The `account` hook wrote the row.                                                            |
| `u_1`     | `tidal`       | `login_account` | `acc_tidal`   | null           | Clicked Authorise for Tidal while signed in. `linkSocial` created `acc_tidal`, and the `account` hook wrote the row. |
| `u_1`     | `apple_music` | `stored`        | null          | `<encrypted>`  | Clicked Authorise for Apple Music. The MusicKit token was saved through `POST /api/music/apple_music/token`.         |


## User journey

```mermaid
flowchart TD
    Login["User logs in<br/>(email, or OAuth)"] --> Account[("better-auth writes an account row")]
    Account -->|"authoriseFromLoginAccount()"| Mapped{"Can reuse auth token<br/>for provider access?"}
    Mapped -->|"yes: (e.g; Spotify, Tidal)"| LoginRow[("provider_authorisation<br/>token_source: login_account")]
    Mapped -->|"no: (e.g; email, Apple)"| NotAuthorised(["Logged in: true<br/>Music provider authorised: false"])

    LoginRow --> Authorised(["Logged in: true<br/>Music provider authorised: true"])
```

## Authorising a music provider

```mermaid
flowchart TD
    Authorise["Logged-in user clicks 'Authorise with' <br/>for a provider not yet authorised"] --> Which{"Does the provider<br/>have an OAuth login?"}

    Which -->|"yes: (e.g; Spotify, Tidal)"| Link["Login flow: linkSocial()<br/>user signs in to the provider. Uses existing login session."]
    Link --> LinkedAccount[("better-auth writes an account row<br/>linked to the same user")]
    LinkedAccount -->|"authoriseFromLoginAccount()"| LinkedRow[("provider_authorisation row inserted with<br/>token_source: login_account")]

    Which -->|"no: e.g;(Apple Music)"| MusicKit["Provider flow: MusicKit popup<br/>returns a Music User Token"]
    MusicKit --> Post["POST /api/music/apple_music/token"]
    Post -->|"saveStoredToken()"| StoredRow[("provider_authorisation<br/>token_source: stored")]

    LinkedRow --> Done(["Music provider authorised: true"])
    StoredRow --> Done
```
