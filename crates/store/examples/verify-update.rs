// Match tauri-plugin-updater's decoding and verification, including the global signature.
use base64::{Engine, engine::general_purpose::STANDARD};
use minisign_verify::{PublicKey, Signature};
use std::{env, error::Error, fs};

type Result<T> = std::result::Result<T, Box<dyn Error>>;

fn decode(text: &str) -> Result<String> {
    Ok(String::from_utf8(STANDARD.decode(text)?)?)
}

fn verify(archive: &[u8], signature: &str, previous_key: &str, version: &str) -> Result<()> {
    let key = PublicKey::decode(&decode(previous_key)?)?;
    let signature = Signature::decode(&decode(signature)?)?;
    key.verify(archive, &signature, true)?;

    let mut versions = signature
        .trusted_comment()
        .split('\t')
        .filter_map(|field| field.strip_prefix("version:"));
    if versions.next() != Some(version) || versions.next().is_some() {
        return Err(format!("Expected exactly one authenticated version matching {version}").into());
    }
    Ok(())
}

fn main() -> Result<()> {
    check(&env::args().skip(1).collect::<Vec<_>>())
}

fn check(args: &[String]) -> Result<()> {
    let [path, key, version] = args else {
        return Err("Expected archive, previous updater public key and version".into());
    };
    let signature = fs::read_to_string(format!("{path}.sig"))?;
    verify(&fs::read(path)?, signature.trim(), key, version)
}

#[cfg(test)]
mod tests {
    use super::*;
    // Offline test vectors from tauri-plugin-updater 2.14.1, src/updater.rs.
    // A throwaway key pair generated with `tauri signer generate`, and the signature of the
    // payload `test` made with `tauri signer sign --app-version 2.0.0`.
    const PUBLIC_KEY: &str = "untrusted comment: minisign public key: A49EF4746FA6E6D7\nRWTX5qZvdPSepDGWg2bz8n6ArQnBMwgQK1geVosorcbLzcunD+KJ+cYe";
    const SIGNATURE: &str = "untrusted comment: signature from tauri secret key\nRUTX5qZvdPSepPF2zsjvP/L/TQtBLRnWRvaq+4omK1UEugtQp/USrGiI1v762sDy3id3aor7bRC9ETyeot6lMHHrWoZ5hjUM1Qc=\ntrusted comment: timestamp:1791649051\tfile:payload\tversion:2.0.0\nDDq2CLOEl5cQmC2eJRHlnZPVViOZsu1CjpPKQoei4A/XBfkDqGO0B+QMrcrHgEQ5qV3mne75tdFWhJpqUXh9AA==";
    // The public `test` payload vector from minisign-verify, signed without a version.
    const UNVERSIONED_PUBLIC_KEY: &str = "untrusted comment: minisign public key E7620F1842B4E81F\nRWQf6LRCGA9i53mlYecO4IzT51TGPpvWucNSCh1CBM0QTaLn73Y7GFO3";
    const UNVERSIONED_SIGNATURE: &str = "untrusted comment: signature from minisign secret key\nRUQf6LRCGA9i559r3g7V1qNyJDApGip8MfqcadIgT9CuhV3EMhHoN1mGTkUidF/z7SrlQgXdy8ofjb7bNJJylDOocrCo8KLzZwo=\ntrusted comment: timestamp:1633700835\tfile:test\tprehashed\nwLMDjy9FLAuxZ3q4NlEvkgtyhrr0gtTu6KC4KBJdITbbOeAi1zBIYo0v4iTgt8jJpIidRJnp94ABQkJAgAooBQ==";

    fn encode(value: &str) -> String {
        base64::engine::general_purpose::STANDARD.encode(value)
    }

    #[test]
    fn checks_archive_and_authenticated_comment_with_the_previous_key() {
        let key = encode(PUBLIC_KEY);
        let sig = encode(SIGNATURE);
        verify(b"test", &sig, &key, "2.0.0").unwrap();
        assert!(verify(b"changed", &sig, &key, "2.0.0").is_err());
        assert!(verify(b"test", &sig, &encode(UNVERSIONED_PUBLIC_KEY), "2.0.0").is_err());
        assert!(verify(b"test", &sig, &key, "2.0.1").is_err());
        let forged = encode(&SIGNATURE.replace("2.0.0", "2.0.1"));
        assert!(verify(b"test", &forged, &key, "2.0.1").is_err());
        let missing = verify(
            b"test",
            &encode(UNVERSIONED_SIGNATURE),
            &encode(UNVERSIONED_PUBLIC_KEY),
            "2.0.0",
        )
        .unwrap_err();
        assert!(missing.to_string().contains("version"));
    }

    #[test]
    fn checks_the_files_it_is_given() {
        let folder = tempfile::tempdir().unwrap();
        let archive = folder.path().join("Pigeon.app.tar.gz");
        fs::write(&archive, b"test").unwrap();
        fs::write(folder.path().join("Pigeon.app.tar.gz.sig"), encode(SIGNATURE)).unwrap();
        let args = |version: &str| {
            vec![archive.display().to_string(), encode(PUBLIC_KEY), version.to_string()]
        };
        check(&args("2.0.0")).unwrap();
        assert!(check(&args("2.0.1")).is_err());
        fs::write(&archive, b"changed").unwrap();
        assert!(check(&args("2.0.0")).is_err());
        assert!(check(&args("2.0.0")[..2]).is_err());
    }
}
