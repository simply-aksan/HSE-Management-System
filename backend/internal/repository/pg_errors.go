package repository

import (
	"errors"

	"github.com/jackc/pgx/v5/pgconn"
)

var ErrInvalidReference = errors.New("referensi ID (user/dokumen) tidak valid atau tidak ditemukan")

func isInvalidUUID(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "22P02"
}

func isForeignKeyViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23503"
}
