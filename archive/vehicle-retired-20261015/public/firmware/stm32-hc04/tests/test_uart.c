#include <assert.h>
#include <string.h>
#include <stdio.h>
#include "../Hardware/UartLink.h"
#include "../User/AutoTune.h"
static unsigned errors, rxByte, rxPort;
uint32_t AT_Lock(void) { return 0; }
void AT_Unlock(uint32_t previous) { (void)previous; }
void AT_RxError(uint8_t port) { rxPort = port; ++errors; }
void AT_RxByte(uint8_t port, uint8_t byte) { rxPort = port; rxByte = byte; }
void USART_ITConfig(USART_TypeDef *uart, int interrupt, int enable)
{ if (interrupt == USART_IT_TXE) uart->txEnabled = (uint32_t)enable; }
int USART_GetITStatus(USART_TypeDef *uart, int interrupt)
{ return interrupt == USART_IT_TXE ? (int)uart->txEnabled : 0; }
int main(void)
{
    USART_TypeDef wired = {0}, bluetooth = {0};
    char full[256];
    unsigned i;
    UartLink_Init(AT_WIRED, &wired); UartLink_Init(AT_BLUETOOTH, &bluetooth);
    memset(full, 'x', 255); full[255] = 0;
    assert(UartLink_Send(AT_WIRED, full));
    assert(!UartLink_Send(AT_WIRED, "OK,Stop\n"));
    assert(UartLink_Send(AT_BLUETOOTH, "abc"));
    for (i = 0; i < 255; ++i) {
        UartLink_IRQHandler(AT_WIRED, &wired);
        assert(wired.DR == 'x');
    }
    UartLink_IRQHandler(AT_WIRED, &wired); assert(!wired.txEnabled);
    assert(UartLink_Send(AT_WIRED, "OK,Stop\n"));
    for (i = 0; "OK,Stop\n"[i]; ++i) {
        UartLink_IRQHandler(AT_WIRED, &wired);
        assert(wired.DR == (uint8_t)"OK,Stop\n"[i]);
    }
    for (i = 0; i < 3; ++i) {
        UartLink_IRQHandler(AT_BLUETOOTH, &bluetooth);
        assert(bluetooth.DR == (uint8_t)"abc"[i]);
    }
    wired.SR = USART_FLAG_RXNE; wired.DR = '[';
    UartLink_IRQHandler(AT_WIRED, &wired);
    assert(rxByte == '[' && rxPort == AT_WIRED && !errors);
    wired.SR = USART_FLAG_RXNE | USART_FLAG_ORE;
    UartLink_IRQHandler(AT_WIRED, &wired);
    assert(errors == 1);
    puts("UART queue, wrap, port isolation and error tests: PASS");
}
