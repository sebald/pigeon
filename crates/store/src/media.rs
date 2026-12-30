//! Finds out what a file really is and how big its picture is. Only the
//! content counts, never the name.

use std::fmt::Write as _;
use std::fs::File;
use std::io::{self, Read, Seek, SeekFrom};
use std::path::Path;

use sha2::{Digest, Sha256};

use crate::types::MediaKind;

pub(crate) struct Found {
    pub kind: MediaKind,
    pub extension: &'static str,
    pub width: u32,
    pub height: u32,
}

const ALLOWED: &str = "Allowed are png, jpg, gif, webp, mp4, mov and webm";

/// The error is a sentence for the session, without the file's name.
pub(crate) fn inspect(path: &Path) -> Result<Found, String> {
    let unreadable = |error: io::Error| match error.kind() {
        io::ErrorKind::NotFound => {
            "doesn't exist. Check the path, it is relative to the JSON file".to_string()
        }
        _ => format!("can't be read ({error}). Copy it to a folder you can read"),
    };
    // Asked before opening, because opening a pipe would wait forever.
    if !path.metadata().map_err(unreadable)?.is_file() {
        return Err("isn't a file. Name one picture or video".to_string());
    }
    let mut file = File::open(path).map_err(unreadable)?;
    let mut start = Vec::new();
    file.by_ref()
        .take(64)
        .read_to_end(&mut start)
        .map_err(unreadable)?;

    let (kind, extension) = recognise(&start).ok_or_else(|| {
        format!("isn't a picture or video Pigeon can show. {ALLOWED}, so make a screenshot of it")
    })?;
    let size = match extension {
        "mp4" | "mov" => mp4_size(&mut file).ok().flatten(),
        "webm" => webm_size(&mut file).ok().flatten(),
        _ => image_size(path),
    };
    match size {
        Some((width, height)) if width > 0 && height > 0 => Ok(Found {
            kind,
            extension,
            width,
            height,
        }),
        _ => Err(format!(
            "looks like {extension}, but is damaged or has no picture in it. Make it again"
        )),
    }
}

fn recognise(start: &[u8]) -> Option<(MediaKind, &'static str)> {
    use imagesize::ImageType;
    if start.get(4..8) == Some(b"ftyp") {
        let quicktime = start.get(8..12) == Some(b"qt  ");
        return Some((MediaKind::Video, if quicktime { "mov" } else { "mp4" }));
    }
    if start.starts_with(&[0x1A, 0x45, 0xDF, 0xA3]) {
        let webm = start.windows(4).any(|part| part == b"webm");
        return webm.then_some((MediaKind::Video, "webm"));
    }
    let extension = match imagesize::image_type(start).ok()? {
        ImageType::Png => "png",
        ImageType::Jpeg => "jpg",
        ImageType::Gif => "gif",
        ImageType::Webp => "webp",
        _ => return None,
    };
    Some((MediaKind::Image, extension))
}

fn image_size(path: &Path) -> Option<(u32, u32)> {
    let size = imagesize::size(path).ok()?;
    Some((size.width.try_into().ok()?, size.height.try_into().ok()?))
}

/// From and to, in bytes from the start of the file.
type Span = (u64, u64);

fn mp4_size(file: &mut File) -> io::Result<Option<(u32, u32)>> {
    let end = file.metadata()?.len();
    let Some(mut rest) = find_box(file, (0, end), b"moov")? else {
        return Ok(None);
    };
    while let Some(track) = find_box(file, rest, b"trak")? {
        rest.0 = track.1;
        let Some(header) = find_box(file, track, b"tkhd")? else {
            continue;
        };
        // The header ends with a 3x3 matrix, then width and height as 16.16 numbers.
        let Some(at) = header.1.checked_sub(44).filter(|at| *at >= header.0) else {
            continue;
        };
        let mut end_of_header = [0; 44];
        file.seek(SeekFrom::Start(at))?;
        file.read_exact(&mut end_of_header)?;
        let whole = |at| u16::from_be_bytes([end_of_header[at], end_of_header[at + 1]]) as u32;
        let (width, height) = (whole(36), whole(40));
        if width > 0 && height > 0 {
            // Phones film lying down and store "turn it by 90 degrees".
            let turned = end_of_header[..4] == [0; 4];
            return Ok(Some(if turned {
                (height, width)
            } else {
                (width, height)
            }));
        }
    }
    Ok(None)
}

fn find_box(file: &mut File, (mut at, end): Span, name: &[u8; 4]) -> io::Result<Option<Span>> {
    while at + 8 <= end {
        let mut head = [0; 8];
        file.seek(SeekFrom::Start(at))?;
        file.read_exact(&mut head)?;
        let short = u32::from_be_bytes([head[0], head[1], head[2], head[3]]);
        let (body, size) = match short {
            0 => (at + 8, end - at),
            1 => {
                let mut long = [0; 8];
                file.read_exact(&mut long)?;
                (at + 16, u64::from_be_bytes(long))
            }
            size => (at + 8, size as u64),
        };
        let next = at.saturating_add(size).min(end);
        if next < body {
            return Ok(None);
        }
        if &head[4..] == name {
            return Ok(Some((body, next)));
        }
        at = next;
    }
    Ok(None)
}

fn webm_size(file: &mut File) -> io::Result<Option<(u32, u32)>> {
    const SEGMENT: u64 = 0x1853_8067;
    const TRACKS: u64 = 0x1654_AE6B;
    const TRACK: u64 = 0xAE;
    const VIDEO: u64 = 0xE0;
    const WIDTH: u64 = 0xB0;
    const HEIGHT: u64 = 0xBA;

    let end = file.metadata()?.len();
    let Some(segment) = find_element(file, (0, end), SEGMENT)? else {
        return Ok(None);
    };
    let Some(mut rest) = find_element(file, segment, TRACKS)? else {
        return Ok(None);
    };
    while let Some(track) = find_element(file, rest, TRACK)? {
        rest.0 = track.1;
        let Some(video) = find_element(file, track, VIDEO)? else {
            continue;
        };
        let width = find_element(file, video, WIDTH)?;
        let height = find_element(file, video, HEIGHT)?;
        if let (Some(width), Some(height)) = (width, height) {
            return Ok(Some((
                read_number(file, width)?,
                read_number(file, height)?,
            )));
        }
    }
    Ok(None)
}

fn find_element(file: &mut File, (mut at, end): Span, wanted: u64) -> io::Result<Option<Span>> {
    while at < end {
        file.seek(SeekFrom::Start(at))?;
        let (id, _) = read_vint(file)?;
        let (raw, length) = read_vint(file)?;
        let body = file.stream_position()?;
        // The length without its marker bit. All ones means "until the end".
        let ones = (1u64 << (7 * length)) - 1;
        let size = raw & ones;
        let next = if size == ones {
            end
        } else {
            body.saturating_add(size).min(end)
        };
        if id == wanted {
            return Ok(Some((body, next)));
        }
        at = next.max(body);
    }
    Ok(None)
}

/// The number with its marker bit, and how many bytes it took.
fn read_vint(file: &mut File) -> io::Result<(u64, u32)> {
    let first = read_bytes(file, 1)?;
    let length = (first as u8).leading_zeros() + 1;
    if length > 8 {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let more = length - 1;
    let rest = read_bytes(file, more as usize)?;
    Ok((first << (8 * more) | rest, length))
}

fn read_number(file: &mut File, (from, to): Span) -> io::Result<u32> {
    file.seek(SeekFrom::Start(from))?;
    // A damaged file can say that it ends before it starts.
    read_bytes(file, to.saturating_sub(from).min(4) as usize).map(|value| value as u32)
}

/// Lowercase hex SHA-256 of a file, streamed in fixed-size chunks.
pub(crate) fn sha256(path: &Path) -> io::Result<String> {
    let mut file = File::open(path)?;
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 1 << 16];
    loop {
        let read = file.read(&mut buffer)?;
        if read == 0 {
            break;
        }
        hasher.update(&buffer[..read]);
    }
    let digest = hasher.finalize();
    let mut hex = String::with_capacity(digest.len() * 2);
    for byte in digest {
        let _ = write!(hex, "{byte:02x}");
    }
    Ok(hex)
}

/// Up to 8 bytes as one number, the biggest part first.
fn read_bytes(file: &mut File, count: usize) -> io::Result<u64> {
    let mut bytes = [0; 8];
    file.read_exact(&mut bytes[8 - count..])?;
    Ok(u64::from_be_bytes(bytes))
}
