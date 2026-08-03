package id.my.bayubmtr.dompet;

import android.os.CancellationSignal;

import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialCancellationException;
import androidx.credentials.exceptions.GetCredentialException;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;

import java.util.concurrent.Executor;

@CapacitorPlugin(name = "GoogleAuth")
public class GoogleAuthPlugin extends Plugin {
    private CancellationSignal cancellationSignal;

    @PluginMethod
    public void signIn(PluginCall call) {
        String clientId = call.getString("clientId");
        String nonce = call.getString("nonce");
        if (clientId == null || clientId.isBlank() || nonce == null || nonce.isBlank()) {
            call.reject("Google Client ID atau nonce belum dikonfigurasi", "INVALID_CONFIG");
            return;
        }

        GetSignInWithGoogleOption googleOption = new GetSignInWithGoogleOption.Builder(clientId)
            .setNonce(nonce)
            .build();
        GetCredentialRequest request = new GetCredentialRequest.Builder()
            .addCredentialOption(googleOption)
            .build();

        CredentialManager credentialManager = CredentialManager.create(getContext());
        cancellationSignal = new CancellationSignal();
        Executor executor = ContextCompat.getMainExecutor(getContext());
        credentialManager.getCredentialAsync(
            getActivity(),
            request,
            cancellationSignal,
            executor,
            new androidx.credentials.CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                @Override
                public void onResult(GetCredentialResponse result) {
                    resolveGoogleCredential(call, result.getCredential());
                }

                @Override
                public void onError(@NonNull GetCredentialException error) {
                    if (error instanceof GetCredentialCancellationException) {
                        call.reject("Login Google dibatalkan", "SIGN_IN_CANCELLED", error);
                    } else {
                        call.reject("Tidak dapat masuk dengan Google", "GOOGLE_SIGN_IN_FAILED", error);
                    }
                }
            }
        );
    }

    private void resolveGoogleCredential(PluginCall call, Credential credential) {
        if (!(credential instanceof CustomCredential)
            || !GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(credential.getType())) {
            call.reject("Tipe kredensial Google tidak didukung", "UNSUPPORTED_CREDENTIAL");
            return;
        }

        try {
            GoogleIdTokenCredential googleCredential = GoogleIdTokenCredential.createFrom(credential.getData());
            JSObject result = new JSObject();
            result.put("credential", googleCredential.getIdToken());
            call.resolve(result);
        } catch (RuntimeException error) {
            call.reject("Kredensial Google tidak valid", "INVALID_GOOGLE_TOKEN", error);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (cancellationSignal != null) cancellationSignal.cancel();
        super.handleOnDestroy();
    }
}
