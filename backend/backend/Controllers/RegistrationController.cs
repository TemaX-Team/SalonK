using System.ComponentModel.DataAnnotations;
using backend.Authorization;
using backend.DTOs.Registration;
using backend.Services.Registration;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace backend.Controllers;

[ApiController]
[Authorize]
[AllowUnapprovedArtist] // SLK-64: a new artist registers before being approved.
[Route("api/[controller]")]
public class RegistrationController : ControllerBase
{
    private const string ClaimNamespace =
        "https://salonk.app/";

    private readonly IRegistrationService _registrationService;

    public RegistrationController(
        IRegistrationService registrationService)
    {
        _registrationService = registrationService;
    }

    [HttpPost]
    public async Task<IActionResult> Register(
        CancellationToken cancellationToken)
    {
        var authUserId = User.GetAuthUserId();

        var accountType = User.FindFirst(
            ClaimNamespace + "account_type")?.Value;

        var fullName = User.FindFirst(
            ClaimNamespace + "full_name")?.Value;

        var phoneNumber = User.FindFirst(
            ClaimNamespace + "phone_number")?.Value;

        var email = User.FindFirst(
            ClaimNamespace + "email")?.Value;

        if (string.IsNullOrWhiteSpace(authUserId))
        {
            return Unauthorized("User identity is missing.");
        }

        if (string.IsNullOrWhiteSpace(accountType))
        {
            return BadRequest("Account type is missing.");
        }

        var request = new RegistrationRequestDTO
        {
            FullName = fullName ?? string.Empty,
            PhoneNumber = phoneNumber ?? string.Empty,
            Email = email
        };

        var validationResults = new List<ValidationResult>();

        if (!Validator.TryValidateObject(
                request,
                new ValidationContext(request),
                validationResults,
                validateAllProperties: true))
        {
            return BadRequest(
                validationResults.Select(r => r.ErrorMessage));
        }

        try
        {
            await _registrationService.RegisterAsync(
                authUserId,
                accountType,
                request,
                cancellationToken);

            return StatusCode(
                StatusCodes.Status201Created,
                new
                {
                    message = "Account successfully created.",
                    accountType
                });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(ex.Message);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(ex.Message);
        }
        catch (DbUpdateException ex)
            when (ex.InnerException is PostgresException pg &&
                  pg.SqlState == PostgresErrorCodes.UniqueViolation)
        {
            return Conflict("An account already exists.");
        }
    }
}