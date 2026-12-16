using System.Net;
using System.Text;
using System.Text.RegularExpressions;
using backend.Services.FileStorage;
using CloudinaryDotNet;
using HttpMethod = System.Net.Http.HttpMethod;

namespace backend.Tests.Gallery;

public class FileStorageServiceTests : IDisposable
{
    private readonly FakeCloudinaryHandler _handler;
    private readonly HttpClient _httpClient;
    private readonly FileStorageService _service;

    private const string PublicId =
        "salonk/gallery/test-image";

    private const string SecureUrl =
        "https://res.cloudinary.com/test-cloud/image/upload/test-image.png";

    public FileStorageServiceTests()
    {
        _handler = new FakeCloudinaryHandler();

        _httpClient = new HttpClient(_handler);

        var account = new Account(
            "test-cloud",
            "test-api-key",
            "test-api-secret");

        var cloudinary = new Cloudinary(account);

        cloudinary.Api.Client = _httpClient;

        _service = new FileStorageService(cloudinary);
    }

    private static MemoryStream CreateImage()
    {
        var bytes = Convert.FromBase64String(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=");

        return new MemoryStream(bytes);
    }

    // Upload tests

    [Fact]
    public async Task UploadAsync_ReturnsPublicIdAndSecureUrl()
    {
        _handler.ResponseBody = $$"""
        {
            "public_id": "{{PublicId}}",
            "secure_url": "{{SecureUrl}}",
            "resource_type": "image",
            "format": "png"
        }
        """;

        using var stream = CreateImage();

        var result = await _service.UploadAsync(
            stream,
            "test-image.png");

        Assert.Equal(PublicId, result.PublicId);
        Assert.Equal(SecureUrl, result.Url);

        Assert.Single(_handler.Requests);

        Assert.EndsWith(
            "/image/upload",
            _handler.Requests[0].Url);

        Assert.Equal(
            HttpMethod.Post,
            _handler.Requests[0].Method);
    }

    [Fact]
    public async Task UploadAsync_UsesGalleryPublicIdPrefix()
    {
        _handler.ResponseBody = $$"""
        {
            "public_id": "{{PublicId}}",
            "secure_url": "{{SecureUrl}}"
        }
        """;

        using var stream = CreateImage();

        await _service.UploadAsync(
            stream,
            "test-image.png");

        var request = Assert.Single(
            _handler.Requests);

        Assert.Contains(
            "salonk/gallery/",
            request.Body);

        var generatedId = ExtractPublicId(
            request.Body);

        Assert.StartsWith(
            "salonk/gallery/",
            generatedId);

        var identifier = generatedId[
            "salonk/gallery/".Length..];

        Assert.True(
            Guid.TryParse(identifier, out _));
    }

    [Fact]
    public async Task UploadAsync_GeneratesUniquePublicIds()
    {
        _handler.ResponseBody = $$"""
        {
            "public_id": "{{PublicId}}",
            "secure_url": "{{SecureUrl}}"
        }
        """;

        using var firstStream = CreateImage();

        await _service.UploadAsync(
            firstStream,
            "first.png");

        using var secondStream = CreateImage();

        await _service.UploadAsync(
            secondStream,
            "second.png");

        Assert.Equal(
            2,
            _handler.Requests.Count);

        var firstId = ExtractPublicId(
            _handler.Requests[0].Body);

        var secondId = ExtractPublicId(
            _handler.Requests[1].Body);

        Assert.NotEqual(firstId, secondId);
    }

    [Fact]
    public async Task UploadAsync_SendsCorrectFileName()
    {
        _handler.ResponseBody = $$"""
        {
            "public_id": "{{PublicId}}",
            "secure_url": "{{SecureUrl}}"
        }
        """;

        using var stream = CreateImage();

        await _service.UploadAsync(
            stream,
            "larry.png");

        var request = Assert.Single(
            _handler.Requests);

        Assert.Contains(
            "larry.png",
            request.Body);
    }

    [Fact]
    public async Task UploadAsync_ThrowsWhenCloudinaryReturnsError()
    {
        _handler.StatusCode =
            HttpStatusCode.BadRequest;

        _handler.ResponseBody = """
        {
            "error": {
                "message": "Invalid image file"
            }
        }
        """;

        using var stream = CreateImage();

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => _service.UploadAsync(
                    stream,
                    "invalid.png"));

        Assert.Equal(
            "Invalid image file",
            exception.Message);
    }

    // Deletion tests

    [Fact]
    public async Task DeleteAsync_DeletesImageSuccessfully()
    {
        _handler.ResponseBody = """
        {
            "result": "ok"
        }
        """;

        await _service.DeleteAsync(PublicId);

        var request = Assert.Single(
            _handler.Requests);

        Assert.EndsWith(
            "/image/destroy",
            request.Url);

        Assert.Equal(
            HttpMethod.Post,
            request.Method);

        Assert.Contains(
            PublicId,
            Uri.UnescapeDataString(request.Body));
    }

    [Fact]
    public async Task DeleteAsync_AcceptsImageAlreadyMissing()
    {
        _handler.ResponseBody = """
        {
            "result": "not found"
        }
        """;

        var exception = await Record.ExceptionAsync(
            () => _service.DeleteAsync(PublicId));

        Assert.Null(exception);

        Assert.Single(_handler.Requests);
    }

    [Fact]
    public async Task DeleteAsync_RequestsCacheInvalidation()
    {
        _handler.ResponseBody = """
        {
            "result": "ok"
        }
        """;

        await _service.DeleteAsync(PublicId);

        var request = Assert.Single(
            _handler.Requests);

        var body = Uri.UnescapeDataString(
            request.Body);

        Assert.Contains(
            "invalidate",
            body);

        Assert.Matches(
            @"(?is)invalidate.{0,100}true",
            body);
    }

    [Fact]
    public async Task DeleteAsync_ThrowsWhenCloudinaryReturnsError()
    {
        _handler.StatusCode =
            HttpStatusCode.BadRequest;

        _handler.ResponseBody = """
        {
            "error": {
                "message": "Unable to delete image"
            }
        }
        """;

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => _service.DeleteAsync(PublicId));

        Assert.Equal(
            "Unable to delete image",
            exception.Message);
    }

    [Theory]
    [InlineData("failed")]
    [InlineData("error")]
    [InlineData("unexpected")]
    public async Task DeleteAsync_RejectsUnexpectedResults(
        string result)
    {
        _handler.ResponseBody = $$"""
        {
            "result": "{{result}}"
        }
        """;

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => _service.DeleteAsync(PublicId));

        Assert.Equal(
            "Image deletion failed.",
            exception.Message);
    }

    [Fact]
    public async Task DeleteAsync_RejectsMissingResult()
    {
        _handler.ResponseBody = "{}";

        var exception =
            await Assert.ThrowsAsync<InvalidOperationException>(
                () => _service.DeleteAsync(PublicId));

        Assert.Equal(
            "Image deletion failed.",
            exception.Message);
    }

    // Helpers

    private static string ExtractPublicId(string body)
    {
        var match = Regex.Match(
            body,
            @"salonk/gallery/[0-9a-fA-F-]{36}");

        Assert.True(
            match.Success,
            "The upload request did not contain a gallery public ID.");

        return match.Value;
    }

    public void Dispose()
    {
        _httpClient.Dispose();
    }

    // Intercepts Cloudinary HTTP requests.
    // No requests are sent to the real Cloudinary API.

    private sealed class FakeCloudinaryHandler
        : HttpMessageHandler
    {
        public HttpStatusCode StatusCode { get; set; } =
            HttpStatusCode.OK;

        public string ResponseBody { get; set; } =
            "{}";

        public List<CapturedRequest> Requests { get; } =
            [];

        protected override async Task<HttpResponseMessage>
            SendAsync(
                HttpRequestMessage request,
                CancellationToken cancellationToken)
        {
            var body = request.Content is null
                ? string.Empty
                : await request.Content.ReadAsStringAsync(
                    cancellationToken);

            Requests.Add(
                new CapturedRequest(
                    request.Method,
                    request.RequestUri!.AbsoluteUri,
                    body));

            return new HttpResponseMessage(StatusCode)
            {
                Content = new StringContent(
                    ResponseBody,
                    Encoding.UTF8,
                    "application/json"),

                RequestMessage = request
            };
        }
    }

    private sealed record CapturedRequest(
        HttpMethod Method,
        string Url,
        string Body);
}