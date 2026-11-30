use std::fmt;
use serde::Serialize;

#[derive(Debug)]
pub enum AppError {
    Database(String),
    Clipboard(String),
    Io(String),
    Invalid(String),
    NotFound(String),
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            AppError::Database(m) => write!(f, "Database error: {m}"),
            AppError::Clipboard(m) => write!(f, "Clipboard error: {m}"),
            AppError::Io(m) => write!(f, "Filesystem error: {m}"),
            AppError::Invalid(m) => write!(f, "Invalid input: {m}"),
            AppError::NotFound(m) => write!(f, "Not found: {m}"),
        }
    }
}

impl std::error::Error for AppError {}

impl Serialize for AppError {
    fn serialize<S>(&self, serializer: S) -> Result<S::Ok, S::Error>
    where
        S: serde::Serializer,
    {
        serializer.serialize_str(&self.to_string())
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(value: rusqlite::Error) -> Self {
        AppError::Database(value.to_string())
    }
}

impl From<std::io::Error> for AppError {
    fn from(value: std::io::Error) -> Self {
        AppError::Io(value.to_string())
    }
}

impl From<serde_json::Error> for AppError {
    fn from(value: serde_json::Error) -> Self {
        AppError::Invalid(value.to_string())
    }
}

pub type AppResult<T> = Result<T, AppError>;
