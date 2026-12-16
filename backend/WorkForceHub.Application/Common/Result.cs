namespace WorkForceHub.Application.Common;

public enum ErrorType
{
    Validation = 0,
    Unauthorized = 1,
    Forbidden = 2,
    NotFound = 3,
    Conflict = 4,
    TooManyRequests = 5
}

public sealed record AppError(
    ErrorType Type,
    string Title,
    string Detail,
    IReadOnlyDictionary<string, string[]>? ValidationErrors = null);

public class Result
{
    protected Result(bool isSuccess, AppError? error)
    {
        IsSuccess = isSuccess;
        Error = error;
    }

    public bool IsSuccess { get; }
    public bool IsFailure => !IsSuccess;
    public AppError? Error { get; }

    public static Result Success() => new(true, null);
    public static Result Failure(AppError error) => new(false, error);

    public static Result Validation(string detail, IReadOnlyDictionary<string, string[]>? errors = null) =>
        Failure(new AppError(ErrorType.Validation, "Validation failed.", detail, errors));

    public static Result Unauthorized(string detail = "Authentication failed.") =>
        Failure(new AppError(ErrorType.Unauthorized, "Unauthorized.", detail));

    public static Result Forbidden(string detail = "You do not have permission to perform this action.") =>
        Failure(new AppError(ErrorType.Forbidden, "Forbidden.", detail));

    public static Result NotFound(string detail = "Resource not found.") =>
        Failure(new AppError(ErrorType.NotFound, "Not found.", detail));

    public static Result Conflict(string detail) =>
        Failure(new AppError(ErrorType.Conflict, "Conflict.", detail));
}

public sealed class Result<T> : Result
{
    private Result(T? value, bool isSuccess, AppError? error)
        : base(isSuccess, error)
    {
        Value = value;
    }

    public T? Value { get; }

    public static Result<T> Success(T value) => new(value, true, null);
    public new static Result<T> Failure(AppError error) => new(default, false, error);

    public new static Result<T> Validation(string detail, IReadOnlyDictionary<string, string[]>? errors = null) =>
        Failure(new AppError(ErrorType.Validation, "Validation failed.", detail, errors));

    public new static Result<T> Unauthorized(string detail = "Authentication failed.") =>
        Failure(new AppError(ErrorType.Unauthorized, "Unauthorized.", detail));

    public new static Result<T> Forbidden(string detail = "You do not have permission to perform this action.") =>
        Failure(new AppError(ErrorType.Forbidden, "Forbidden.", detail));

    public new static Result<T> NotFound(string detail = "Resource not found.") =>
        Failure(new AppError(ErrorType.NotFound, "Not found.", detail));

    public new static Result<T> Conflict(string detail) =>
        Failure(new AppError(ErrorType.Conflict, "Conflict.", detail));
}
