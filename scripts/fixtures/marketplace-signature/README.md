Public fixtures copied byte for byte from LibrioxV2
`apps/desktop/src-tauri/src/fixtures/marketplace-registry.json` and
`marketplace-registry.json.minisig`. The public key is `TEST_KEY` from
`apps/desktop/src-tauri/src/marketplace_signature.rs`.

The Rust tests use this pair with `minisign_verify` and `allow_legacy = false`.
The public key packet is 42 bytes (`Ed`, 8-byte key id, 32-byte public key).
The signature packet is 74 bytes (`ED`, the same id, 64-byte signature).
The main signature authenticates BLAKE2b-512 of the exact registry bytes.
The global signature authenticates the main signature followed by the trusted
comment content. No private key is included or needed.

These files are exclusively test inputs. Tests run in disposable directories;
they never supply these fixtures as default production registry inputs.
